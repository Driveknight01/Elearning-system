package com.elearning.module.flashcard.service;

import com.elearning.module.flashcard.dto.WordSuggestionItemDto;
import com.elearning.module.flashcard.dto.WordSuggestionResponse;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Hybrid 3-tier multilingual word suggestion service supporting 8 core languages
 * (en, vi, ja, zh, ko, fr, de, es):
 * 1. Crowdsourced PUBLIC flashcards in PostgreSQL.
 * 2. Curated in-memory 8-language dictionary with accent-folding, Pinyin, and Romaji matching.
 * 3. Live zero-key API fallback (Datamuse for English, Wikipedia Opensearch for other languages)
 *    with in-memory RAM caching.
 */
@Slf4j
@Service
public class WordSuggestionService {

    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
    private static final Pattern NOISY_TRANSLATION_PATTERN = Pattern.compile("([_\\-*=~#]{2,}|https?://|<[^>]+>)");
    private static final Set<String> SUPPORTED_LANGS = Set.of("en", "vi", "ja", "zh", "ko", "fr", "de", "es");
    private static final int MAX_CACHE_SIZE = 1000;

    private record DictEntry(String text, String viText, String enText, String asciiAlias) {}

    private static final Map<String, List<DictEntry>> DICTIONARIES = buildDictionaries();

    private final FlashcardRepository flashcardRepository;
    private final RestClient restClient;
    private final Map<String, List<WordSuggestionItemDto>> cache = new ConcurrentHashMap<>();

    @Autowired
    public WordSuggestionService(FlashcardRepository flashcardRepository) {
        this(flashcardRepository, buildFastRestClient());
    }

    WordSuggestionService(FlashcardRepository flashcardRepository, RestClient restClient) {
        this.flashcardRepository = flashcardRepository;
        this.restClient = restClient;
    }

    private static RestClient buildFastRestClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(1200));
        factory.setReadTimeout(Duration.ofMillis(1800));
        return RestClient.builder().requestFactory(factory).build();
    }

    public WordSuggestionResponse suggest(String rawQuery, String rawLang, String rawSide, int limit) {
        return suggest(rawQuery, rawLang, rawSide, "", "", limit);
    }

    public WordSuggestionResponse suggest(
            String rawQuery,
            String rawLang,
            String rawSide,
            String rawSourceText,
            String rawSourceLang,
            int limit
    ) {
        String query = rawQuery != null ? rawQuery.trim() : "";
        String sourceText = rawSourceText != null ? rawSourceText.trim() : "";
        String lang = normalizeLang(rawLang);
        String sourceLang = StringUtils.hasText(rawSourceLang) ? normalizeLang(rawSourceLang) : ("definition".equalsIgnoreCase(rawSide) ? "en" : "vi");
        String side = "definition".equalsIgnoreCase(rawSide) ? "definition" : "term";
        int safeLimit = Math.min(Math.max(limit, 1), 8);

        if ("math".equals(lang) || "chem".equals(lang)) {
            return WordSuggestionResponse.builder()
                    .query(query)
                    .lang(lang)
                    .side(side)
                    .items(List.of())
                    .build();
        }

        // Mode A: Opposite-side translation/definition suggestion when current field is empty
        if (!StringUtils.hasText(query)) {
            if (!StringUtils.hasText(sourceText) || "math".equals(sourceLang) || "chem".equals(sourceLang)) {
                return WordSuggestionResponse.builder()
                        .query("")
                        .lang(lang)
                        .side(side)
                        .items(List.of())
                        .build();
            }
            return suggestOppositeSide(sourceText, sourceLang, lang, side, safeLimit);
        }

        String cacheKey = lang + "|" + side + "|" + sourceLang + "|" + sourceText.toLowerCase(Locale.ROOT)
                + "|" + query.toLowerCase(Locale.ROOT) + "|" + safeLimit;
        List<WordSuggestionItemDto> cached = cache.get(cacheKey);
        if (cached != null) {
            return WordSuggestionResponse.builder()
                    .query(query)
                    .lang(lang)
                    .side(side)
                    .items(cached)
                    .build();
        }

        Map<String, WordSuggestionItemDto> merged = new LinkedHashMap<>();

        // Tier 0 (Context-aware priority): if opposite side already has text (e.g. Term="さくら"),
        // prioritize matching translations (e.g. "hoa anh đào") when user types "hoa" in Definition!
        if (StringUtils.hasText(sourceText) && !"math".equals(sourceLang) && !"chem".equals(sourceLang)) {
            WordSuggestionResponse oppositeRes = suggestOppositeSide(sourceText, sourceLang, lang, side, Math.max(safeLimit, 5));
            String qLower = query.toLowerCase(Locale.ROOT);
            String qFolded = foldAccents(qLower);
            for (WordSuggestionItemDto cand : oppositeRes.getItems()) {
                if (merged.size() >= safeLimit) break;
                String candLower = cand.getText().toLowerCase(Locale.ROOT);
                String candFolded = foldAccents(candLower);
                if (candLower.startsWith(qLower) || candFolded.startsWith(qFolded)
                        || candLower.contains(qLower) || candFolded.contains(qFolded)) {
                    merged.putIfAbsent(candLower, cand);
                }
            }
        }

        // Tier 1: Crowdsourced PUBLIC flashcards in PostgreSQL (filtered strictly by language)
        if (query.length() >= 2) {
            try {
                List<Object[]> rows = "definition".equals(side)
                        ? flashcardRepository.findTopPublicDefinitionSuggestions(query, lang, PageRequest.of(0, safeLimit * 2))
                        : flashcardRepository.findTopPublicTermSuggestions(query, lang, PageRequest.of(0, safeLimit * 2));
                for (Object[] row : rows) {
                    if (merged.size() >= safeLimit) break;
                    String primary = row[0] != null ? row[0].toString().trim() : "";
                    String paired = row[1] != null ? row[1].toString().trim() : "";
                    if (!StringUtils.hasText(primary)) continue;
                    String key = primary.toLowerCase(Locale.ROOT);
                    merged.putIfAbsent(key, WordSuggestionItemDto.builder()
                            .text(primary)
                            .pairedText(paired)
                            .lang(lang)
                            .source("db")
                            .build());
                }
            } catch (Exception ex) {
                log.debug("DB suggestion query skipped: {}", ex.getMessage());
            }
        }

        // Tier 2: Curated 8-language in-memory dictionary (exact + accent-folded / Pinyin / Romaji)
        if (merged.size() < safeLimit) {
            List<DictEntry> dict = DICTIONARIES.getOrDefault(lang, List.of());
            String qLower = query.toLowerCase(Locale.ROOT);
            String qFolded = foldAccents(qLower);

            // Pass A: strict prefix matches first
            for (DictEntry entry : dict) {
                if (merged.size() >= safeLimit) break;
                if (matchesPrefix(entry, qLower, qFolded)) {
                    addDictionaryEntry(merged, entry, lang);
                }
            }
            // Pass B: substring matches if still not enough
            if (merged.size() < safeLimit && query.length() >= 2) {
                for (DictEntry entry : dict) {
                    if (merged.size() >= safeLimit) break;
                    if (matchesContains(entry, qLower, qFolded)) {
                        addDictionaryEntry(merged, entry, lang);
                    }
                }
            }
        }

        // Tier 3: Live zero-key external autocomplete (Datamuse for EN, Wiktionary + Wikipedia for other 7 langs)
        if (merged.size() < safeLimit && query.length() >= 2 && SUPPORTED_LANGS.contains(lang)) {
            int remaining = safeLimit - merged.size();
            List<WordSuggestionItemDto> external = "en".equals(lang)
                    ? fetchFromDatamuse(query, Math.max(remaining + 4, 8))
                    : fetchFromWikimediaOpensearch(query, lang, Math.max(remaining + 3, 6));
            for (WordSuggestionItemDto item : external) {
                if (merged.size() >= safeLimit) break;
                String key = item.getText().toLowerCase(Locale.ROOT);
                merged.putIfAbsent(key, item);
            }
        }

        List<WordSuggestionItemDto> finalItems = new ArrayList<>(merged.values());
        if (cache.size() >= MAX_CACHE_SIZE) {
            cache.clear();
        }
        cache.put(cacheKey, finalItems);

        return WordSuggestionResponse.builder()
                .query(query)
                .lang(lang)
                .side(side)
                .items(finalItems)
                .build();
    }

    private WordSuggestionResponse suggestOppositeSide(
            String sourceText,
            String sourceLang,
            String targetLang,
            String side,
            int safeLimit
    ) {
        String cacheKey = "pair|" + sourceLang + "->" + targetLang + "|" + side + "|"
                + sourceText.toLowerCase(Locale.ROOT) + "|" + safeLimit;
        List<WordSuggestionItemDto> cached = cache.get(cacheKey);
        if (cached != null) {
            return WordSuggestionResponse.builder()
                    .query(sourceText)
                    .lang(targetLang)
                    .side(side)
                    .items(cached)
                    .build();
        }

        Map<String, WordSuggestionItemDto> merged = new LinkedHashMap<>();

        // Tier 1: Exact match from PUBLIC flashcards in PostgreSQL (filtered strictly by termLang & defLang)
        try {
            List<Object[]> rows = "definition".equals(side)
                    ? flashcardRepository.findTopDefinitionsForExactTerm(sourceText, sourceLang, targetLang, PageRequest.of(0, safeLimit * 2))
                    : flashcardRepository.findTopTermsForExactDefinition(sourceText, targetLang, sourceLang, PageRequest.of(0, safeLimit * 2));
            for (Object[] row : rows) {
                if (merged.size() >= safeLimit) break;
                String candidate = row[0] != null ? row[0].toString().trim() : "";
                if (!StringUtils.hasText(candidate)) continue;
                merged.putIfAbsent(candidate.toLowerCase(Locale.ROOT), WordSuggestionItemDto.builder()
                        .text(candidate)
                        .pairedText(sourceText)
                        .lang(targetLang)
                        .source("db")
                        .build());
            }
        } catch (Exception ex) {
            log.debug("DB exact-pair suggestion skipped: {}", ex.getMessage());
        }

        // Tier 2: Built-in 8-language dictionary exact match (supports both VI and EN target meanings cleanly)
        Set<String> blockedAliases = new java.util.HashSet<>();
        if (merged.size() < safeLimit) {
            String srcLower = sourceText.toLowerCase(Locale.ROOT);
            String srcFolded = foldAccents(srcLower);
            List<DictEntry> srcDict = DICTIONARIES.getOrDefault(sourceLang, List.of());
            for (DictEntry entry : srcDict) {
                if (entry.text().equalsIgnoreCase(sourceText) || foldAccents(entry.text().toLowerCase(Locale.ROOT)).equals(srcFolded)) {
                    if (StringUtils.hasText(entry.asciiAlias())) {
                        for (String alias : entry.asciiAlias().split(",")) {
                            String a = alias.trim().toLowerCase(Locale.ROOT);
                            if (StringUtils.hasText(a)) blockedAliases.add(a);
                        }
                    }
                    String targetMeanings = "vi".equals(targetLang)
                            ? entry.viText()
                            : "en".equals(targetLang)
                                ? entry.enText()
                                : "";
                    if (StringUtils.hasText(targetMeanings)) {
                        for (String part : targetMeanings.split(",")) {
                            String cleaned = part.trim();
                            if (StringUtils.hasText(cleaned) && merged.size() < safeLimit) {
                                merged.putIfAbsent(cleaned.toLowerCase(Locale.ROOT), WordSuggestionItemDto.builder()
                                        .text(cleaned)
                                        .pairedText(sourceText)
                                        .lang(targetLang)
                                        .source("dictionary")
                                        .build());
                            }
                        }
                    }
                }
            }
        }

        // Tier 3: Live MyMemory Translation API (strict quality filter: no underscores, no romaji echo)
        if (merged.size() < safeLimit && !sourceLang.equals(targetLang)
                && SUPPORTED_LANGS.contains(sourceLang) && SUPPORTED_LANGS.contains(targetLang)) {
            List<WordSuggestionItemDto> translations = fetchTranslationsFromMyMemory(
                    sourceText, sourceLang, targetLang, safeLimit - merged.size() + 4, blockedAliases
            );
            for (WordSuggestionItemDto item : translations) {
                if (merged.size() >= safeLimit) break;
                merged.putIfAbsent(item.getText().toLowerCase(Locale.ROOT), item);
            }
        }

        // Tier 4: Enrich to always reach 3 rich suggestions using synonyms (Datamuse for EN) or Wiktionary/Wikipedia
        if (merged.size() < safeLimit && !merged.isEmpty() && SUPPORTED_LANGS.contains(targetLang)) {
            String seedText = merged.values().iterator().next().getText();
            int remaining = safeLimit - merged.size();
            List<WordSuggestionItemDto> extras = "en".equals(targetLang)
                    ? fetchEnglishSynonymsFromDatamuse(seedText, remaining + 3, blockedAliases)
                    : fetchFromWikimediaOpensearch(seedText, targetLang, remaining + 3);
            for (WordSuggestionItemDto extra : extras) {
                if (merged.size() >= safeLimit) break;
                String cleaned = extra.getText().trim();
                if (NOISY_TRANSLATION_PATTERN.matcher(cleaned).find()) continue;
                if (blockedAliases.contains(cleaned.toLowerCase(Locale.ROOT))) continue;
                merged.putIfAbsent(cleaned.toLowerCase(Locale.ROOT), WordSuggestionItemDto.builder()
                        .text(cleaned)
                        .pairedText(sourceText)
                        .lang(targetLang)
                        .source(extra.getSource())
                        .build());
            }
        }

        List<WordSuggestionItemDto> finalItems = new ArrayList<>(merged.values());
        if (cache.size() >= MAX_CACHE_SIZE) {
            cache.clear();
        }
        cache.put(cacheKey, finalItems);

        return WordSuggestionResponse.builder()
                .query(sourceText)
                .lang(targetLang)
                .side(side)
                .items(finalItems)
                .build();
    }

    private void addDictionaryEntry(Map<String, WordSuggestionItemDto> merged, DictEntry entry, String lang) {
        String key = entry.text().toLowerCase(Locale.ROOT);
        merged.putIfAbsent(key, WordSuggestionItemDto.builder()
                .text(entry.text())
                .pairedText(StringUtils.hasText(entry.viText()) ? entry.viText() : entry.enText())
                .lang(lang)
                .source("dictionary")
                .build());
    }

    private boolean matchesPrefix(DictEntry entry, String qLower, String qFolded) {
        String textLower = entry.text().toLowerCase(Locale.ROOT);
        if (textLower.startsWith(qLower)) return true;
        if (foldAccents(textLower).startsWith(qFolded)) return true;
        if (StringUtils.hasText(entry.asciiAlias())) {
            for (String alias : entry.asciiAlias().split(",")) {
                if (alias.trim().toLowerCase(Locale.ROOT).startsWith(qFolded)) {
                    return true;
                }
            }
        }
        return false;
    }

    private boolean matchesContains(DictEntry entry, String qLower, String qFolded) {
        String textLower = entry.text().toLowerCase(Locale.ROOT);
        if (textLower.contains(qLower)) return true;
        if (foldAccents(textLower).contains(qFolded)) return true;
        return StringUtils.hasText(entry.asciiAlias())
                && entry.asciiAlias().toLowerCase(Locale.ROOT).contains(qFolded);
    }

    private List<WordSuggestionItemDto> fetchFromDatamuse(String query, int limit) {
        List<WordSuggestionItemDto> items = new ArrayList<>();
        try {
            URI uri = UriComponentsBuilder.fromHttpUrl("https://api.datamuse.com/sug")
                    .queryParam("s", query)
                    .queryParam("max", limit)
                    .encode(StandardCharsets.UTF_8)
                    .build()
                    .toUri();
            JsonNode root = restClient.get().uri(uri).retrieve().body(JsonNode.class);
            if (root != null && root.isArray()) {
                for (JsonNode node : root) {
                    String word = node.path("word").asText("").trim();
                    if (StringUtils.hasText(word)) {
                        items.add(WordSuggestionItemDto.builder()
                                .text(word)
                                .pairedText("")
                                .lang("en")
                                .source("datamuse")
                                .build());
                    }
                }
            }
        } catch (Exception ex) {
            log.debug("Datamuse suggest skipped for '{}': {}", query, ex.getMessage());
        }
        return items;
    }

    private List<WordSuggestionItemDto> fetchFromWikimediaOpensearch(String query, String lang, int limit) {
        List<WordSuggestionItemDto> items = new ArrayList<>();
        // 1) Try Wiktionary first (real dictionary words & phrases)
        fetchOpensearchHost(lang + ".wiktionary.org", query, lang, limit, "wiktionary", items);
        // 2) Top up with Wikipedia if Wiktionary didn't return enough entries
        if (items.size() < limit) {
            fetchOpensearchHost(lang + ".wikipedia.org", query, lang, limit - items.size(), "wikipedia", items);
        }
        return items;
    }

    private void fetchOpensearchHost(
            String host,
            String query,
            String lang,
            int limit,
            String sourceName,
            List<WordSuggestionItemDto> target
    ) {
        try {
            URI uri = UriComponentsBuilder.fromHttpUrl("https://" + host + "/w/api.php")
                    .queryParam("action", "opensearch")
                    .queryParam("search", query)
                    .queryParam("limit", limit)
                    .queryParam("namespace", 0)
                    .queryParam("format", "json")
                    .encode(StandardCharsets.UTF_8)
                    .build()
                    .toUri();
            JsonNode root = restClient.get()
                    .uri(uri)
                    .header("User-Agent", "SmartFlashElearning/1.0 (https://localhost; contact@smartflash.local)")
                    .retrieve()
                    .body(JsonNode.class);
            if (root != null && root.isArray() && root.size() >= 2 && root.get(1).isArray()) {
                for (JsonNode titleNode : root.get(1)) {
                    String title = titleNode.asText("").trim();
                    if (StringUtils.hasText(title)) {
                        target.add(WordSuggestionItemDto.builder()
                                .text(title)
                                .pairedText("")
                                .lang(lang)
                                .source(sourceName)
                                .build());
                    }
                }
            }
        } catch (Exception ex) {
            log.debug("{} opensearch skipped for '{}' ({}): {}", host, query, lang, ex.getMessage());
        }
    }

    private List<WordSuggestionItemDto> fetchEnglishSynonymsFromDatamuse(
            String word,
            int limit,
            Set<String> blockedAliases
    ) {
        List<WordSuggestionItemDto> items = new ArrayList<>();
        try {
            URI uri = UriComponentsBuilder.fromHttpUrl("https://api.datamuse.com/words")
                    .queryParam("ml", word)
                    .queryParam("max", limit)
                    .encode(StandardCharsets.UTF_8)
                    .build()
                    .toUri();
            JsonNode root = restClient.get().uri(uri).retrieve().body(JsonNode.class);
            if (root != null && root.isArray()) {
                for (JsonNode node : root) {
                    String syn = node.path("word").asText("").trim();
                    if (!StringUtils.hasText(syn)) continue;
                    if (syn.equalsIgnoreCase(word)) continue;
                    if (blockedAliases != null && blockedAliases.contains(syn.toLowerCase(Locale.ROOT))) continue;
                    items.add(WordSuggestionItemDto.builder()
                            .text(syn)
                            .pairedText("")
                            .lang("en")
                            .source("datamuse")
                            .build());
                }
            }
        } catch (Exception ex) {
            log.debug("Datamuse synonyms skipped for '{}': {}", word, ex.getMessage());
        }
        return items;
    }

    private List<WordSuggestionItemDto> fetchTranslationsFromMyMemory(
            String sourceText,
            String sourceLang,
            String targetLang,
            int limit,
            Set<String> blockedAliases
    ) {
        List<WordSuggestionItemDto> items = new ArrayList<>();
        String srcParam = "zh".equals(sourceLang) ? "zh-CN" : sourceLang;
        String tgtParam = "zh".equals(targetLang) ? "zh-CN" : targetLang;
        String clipped = sourceText.length() > 100 ? sourceText.substring(0, 100).trim() : sourceText;
        try {
            URI uri = UriComponentsBuilder.fromHttpUrl("https://api.mymemory.translated.net/get")
                    .queryParam("q", clipped)
                    .queryParam("langpair", srcParam + "|" + tgtParam)
                    .encode(StandardCharsets.UTF_8)
                    .build()
                    .toUri();
            JsonNode root = restClient.get().uri(uri).retrieve().body(JsonNode.class);
            if (root == null) return items;

            String primary = root.path("responseData").path("translatedText").asText("").trim();
            addSplitTranslationCandidates(items, primary, sourceText, targetLang, limit, blockedAliases);

            JsonNode matches = root.path("matches");
            if (matches.isArray()) {
                for (JsonNode match : matches) {
                    if (items.size() >= limit) break;
                    double matchScore = match.path("match").asDouble(0.0);
                    if (matchScore < 0.35) continue;
                    String cand = match.path("translation").asText("").trim();
                    addSplitTranslationCandidates(items, cand, sourceText, targetLang, limit, blockedAliases);
                }
            }
        } catch (Exception ex) {
            log.debug("MyMemory translation suggest skipped for '{}': {}", clipped, ex.getMessage());
        }
        return items;
    }

    private void addSplitTranslationCandidates(
            List<WordSuggestionItemDto> items,
            String rawCandidate,
            String sourceText,
            String targetLang,
            int limit,
            Set<String> blockedAliases
    ) {
        if (!StringUtils.hasText(rawCandidate)) return;
        for (String part : rawCandidate.split("[;/]")) {
            addTranslationCandidate(items, part, sourceText, targetLang, limit, blockedAliases);
        }
    }

    private void addTranslationCandidate(
            List<WordSuggestionItemDto> items,
            String candidate,
            String sourceText,
            String targetLang,
            int limit,
            Set<String> blockedAliases
    ) {
        if (items.size() >= limit || !StringUtils.hasText(candidate)) return;
        String cleaned = candidate.trim();
        if (cleaned.toUpperCase(Locale.ROOT).startsWith("MYMEMORY WARNING")) return;
        if (cleaned.equalsIgnoreCase(sourceText.trim())) return;
        if (cleaned.length() > 90) return;
        if (NOISY_TRANSLATION_PATTERN.matcher(cleaned).find()) return;
        if (blockedAliases != null && blockedAliases.contains(cleaned.toLowerCase(Locale.ROOT))) return;
        boolean exists = items.stream().anyMatch((i) -> i.getText().equalsIgnoreCase(cleaned));
        if (!exists) {
            items.add(WordSuggestionItemDto.builder()
                    .text(cleaned)
                    .pairedText(sourceText)
                    .lang(targetLang)
                    .source("translation")
                    .build());
        }
    }

    private String normalizeLang(String rawLang) {
        if (!StringUtils.hasText(rawLang)) {
            return "en";
        }
        String code = rawLang.trim().toLowerCase(Locale.ROOT);
        if (code.startsWith("en")) return "en";
        if (code.startsWith("vi")) return "vi";
        if (code.startsWith("ja") || code.equals("jp")) return "ja";
        if (code.startsWith("zh") || code.equals("cn")) return "zh";
        if (code.startsWith("ko") || code.equals("kr")) return "ko";
        if (code.startsWith("fr")) return "fr";
        if (code.startsWith("de")) return "de";
        if (code.startsWith("es")) return "es";
        if (code.equals("math") || code.equals("chem")) return code;
        return "en";
    }

    private static String foldAccents(String input) {
        if (input == null) return "";
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD);
        return COMBINING_MARKS.matcher(normalized)
                .replaceAll("")
                .replace('đ', 'd')
                .replace('Đ', 'D');
    }

    private static Map<String, List<DictEntry>> buildDictionaries() {
        Map<String, List<DictEntry>> map = new LinkedHashMap<>();

        map.put("en", List.of(
                new DictEntry("computer", "máy tính, máy vi tính", "", ""),
                new DictEntry("computer science", "khoa học máy tính", "", ""),
                new DictEntry("community", "cộng đồng", "", ""),
                new DictEntry("compound", "hợp chất, từ ghép", "", ""),
                new DictEntry("competition", "cuộc thi, sự cạnh tranh", "", ""),
                new DictEntry("component", "thành phần, linh kiện", "", ""),
                new DictEntry("communicate", "giao tiếp, truyền đạt", "", ""),
                new DictEntry("comprehensive", "toàn diện, bao quát", "", ""),
                new DictEntry("put off", "trì hoãn", "", ""),
                new DictEntry("give up", "bỏ cuộc", "", ""),
                new DictEntry("figure out", "tìm ra, hiểu ra", "", ""),
                new DictEntry("look forward to", "mong đợi", "", ""),
                new DictEntry("carry out", "tiến hành, thực hiện", "", ""),
                new DictEntry("algorithm", "thuật toán", "", ""),
                new DictEntry("analysis", "sự phân tích", "", ""),
                new DictEntry("application", "ứng dụng, đơn xin", "", ""),
                new DictEntry("architecture", "kiến trúc", "", ""),
                new DictEntry("assessment", "sự đánh giá", "", ""),
                new DictEntry("biology", "sinh học", "", ""),
                new DictEntry("chemistry", "hóa học", "", ""),
                new DictEntry("database", "cơ sở dữ liệu", "", ""),
                new DictEntry("development", "sự phát triển", "", ""),
                new DictEntry("dictionary", "từ điển", "", ""),
                new DictEntry("education", "giáo dục", "", ""),
                new DictEntry("environment", "môi trường", "", ""),
                new DictEntry("experience", "kinh nghiệm", "", ""),
                new DictEntry("grammar", "ngữ pháp", "", ""),
                new DictEntry("history", "lịch sử", "", ""),
                new DictEntry("important", "quan trọng", "", ""),
                new DictEntry("information", "thông tin", "", ""),
                new DictEntry("knowledge", "kiến thức", "", ""),
                new DictEntry("language", "ngôn ngữ", "", ""),
                new DictEntry("learning", "việc học tập", "", ""),
                new DictEntry("library", "thư viện", "", ""),
                new DictEntry("management", "quản lý", "", ""),
                new DictEntry("mathematics", "toán học", "", ""),
                new DictEntry("memory", "trí nhớ, bộ nhớ", "", ""),
                new DictEntry("mountain", "ngọn núi", "", ""),
                new DictEntry("network", "mạng lưới", "", ""),
                new DictEntry("opportunity", "cơ hội", "", ""),
                new DictEntry("physics", "vật lý", "", ""),
                new DictEntry("practice", "luyện tập, thực hành", "", ""),
                new DictEntry("pronunciation", "phát âm", "", ""),
                new DictEntry("research", "nghiên cứu", "", ""),
                new DictEntry("responsibility", "trách nhiệm", "", ""),
                new DictEntry("science", "khoa học", "", ""),
                new DictEntry("software", "phần mềm", "", ""),
                new DictEntry("solution", "giải pháp", "", ""),
                new DictEntry("strategy", "chiến lược", "", ""),
                new DictEntry("student", "học sinh, sinh viên", "", ""),
                new DictEntry("teacher", "giáo viên", "", ""),
                new DictEntry("technology", "công nghệ", "", ""),
                new DictEntry("university", "trường đại học", "", ""),
                new DictEntry("vocabulary", "từ vựng", "", ""),
                new DictEntry("apple", "quả táo", "", ""),
                new DictEntry("coffee", "cà phê", "", ""),
                new DictEntry("weather", "thời tiết", "", "")
        ));

        map.put("vi", List.of(
                new DictEntry("bỏ cuộc", "", "give up, quit", "bo cuoc"),
                new DictEntry("trì hoãn", "", "put off, postpone", "tri hoan"),
                new DictEntry("giải quyết", "", "solve, figure out", "giai quyet"),
                new DictEntry("máy tính", "", "computer", "may tinh"),
                new DictEntry("khoa học máy tính", "", "computer science", "khoa hoc may tinh"),
                new DictEntry("cộng đồng", "", "community", "cong dong"),
                new DictEntry("học tập", "", "learning, study", "hoc tap"),
                new DictEntry("kiến thức", "", "knowledge", "kien thuc"),
                new DictEntry("ngôn ngữ", "", "language", "ngon ngu"),
                new DictEntry("từ vựng", "", "vocabulary", "tu vung"),
                new DictEntry("ngữ pháp", "", "grammar", "ngu phap"),
                new DictEntry("phát âm", "", "pronunciation", "phat am"),
                new DictEntry("giao tiếp", "", "communication", "giao tiep"),
                new DictEntry("giáo dục", "", "education", "giao duc"),
                new DictEntry("khoa học", "", "science", "khoa hoc"),
                new DictEntry("công nghệ", "", "technology", "cong nghe"),
                new DictEntry("môi trường", "", "environment", "moi truong"),
                new DictEntry("phát triển", "", "development", "phat trien"),
                new DictEntry("nghiên cứu", "", "research", "nghien cuu"),
                new DictEntry("giải pháp", "", "solution", "giai phap"),
                new DictEntry("kinh nghiệm", "", "experience", "kinh nghiem"),
                new DictEntry("trách nhiệm", "", "responsibility", "trach nhiem"),
                new DictEntry("cơ hội", "", "opportunity", "co hoi"),
                new DictEntry("thành công", "", "success", "thanh cong"),
                new DictEntry("thử thách", "", "challenge", "thu thach"),
                new DictEntry("tập trung", "", "focus, concentrate", "tap trung"),
                new DictEntry("ghi nhớ", "", "memorize", "ghi nho"),
                new DictEntry("ôn tập", "", "review", "on tap"),
                new DictEntry("thư viện", "", "library", "thu vien"),
                new DictEntry("trường học", "", "school", "truong hoc"),
                new DictEntry("sinh viên", "", "student", "sinh vien"),
                new DictEntry("giáo viên", "", "teacher", "giao vien"),
                new DictEntry("gia đình", "", "family", "gia dinh"),
                new DictEntry("bạn bè", "", "friends", "ban be"),
                new DictEntry("quả táo", "", "apple", "qua tao"),
                new DictEntry("cà phê", "", "coffee", "ca phe"),
                new DictEntry("ngọn núi", "", "mountain", "ngon nui"),
                new DictEntry("thời tiết", "", "weather", "thoi tiet"),
                new DictEntry("toán học", "", "mathematics", "toan hoc"),
                new DictEntry("vật lý", "", "physics", "vat ly"),
                new DictEntry("hóa học", "", "chemistry", "hoa hoc"),
                new DictEntry("sinh học", "", "biology", "sinh hoc"),
                new DictEntry("lịch sử", "", "history", "lich su"),
                new DictEntry("địa lý", "", "geography", "dia ly")
        ));

        map.put("ja", List.of(
                new DictEntry("勉強", "học tập, việc học, ôn bài", "study, learning, studying", "benkyou,べんきょう"),
                new DictEntry("学校", "trường học, nhà trường, ngôi trường", "school, academy, institution", "gakkou,がっこう"),
                new DictEntry("先生", "giáo viên, thầy cô, giảng viên", "teacher, instructor, professor", "sensei,せんせい"),
                new DictEntry("学生", "học sinh, sinh viên, người học", "student, pupil, learner", "gakusei,がくせい"),
                new DictEntry("日本語", "tiếng Nhật, Nhật ngữ", "Japanese language, Japanese", "nihongo,にほんご"),
                new DictEntry("さくら", "hoa anh đào, anh đào (hoa, cây), cây anh đào", "cherry blossom, cherry tree, sakura blossom", "sakura,桜"),
                new DictEntry("桜", "hoa anh đào, cây anh đào, anh đào", "cherry blossom, cherry tree, sakura blossom", "sakura,さくら"),
                new DictEntry("ありがとう", "cảm ơn, xin cảm ơn, đa tạ", "thank you, thanks, appreciation", "arigatou"),
                new DictEntry("おはよう", "chào buổi sáng, chúc buổi sáng tốt lành", "good morning, morning greeting", "ohayou"),
                new DictEntry("こんにちは", "xin chào, chào buổi trưa", "hello, good afternoon, hi", "konnichiwa"),
                new DictEntry("食べる", "ăn, dùng bữa", "to eat, eat, have a meal", "taberu,たべる"),
                new DictEntry("飲む", "uống, dùng đồ uống", "to drink, drink, sip", "nomu,のむ"),
                new DictEntry("行く", "đi, đi đến", "to go, go, head to", "iku,いく"),
                new DictEntry("見る", "xem, nhìn, quan sát", "to see, to watch, to look", "miru,みる"),
                new DictEntry("聞く", "nghe, lắng nghe, hỏi", "to listen, to hear, to ask", "kiku,きく"),
                new DictEntry("話す", "nói, trò chuyện, phát biểu", "to speak, to talk, to chat", "hanasu,はなす"),
                new DictEntry("読む", "đọc, đọc sách", "to read, read", "yomu,よむ"),
                new DictEntry("書く", "viết, ghi chép", "to write, write, note down", "kaku,かく"),
                new DictEntry("友達", "bạn bè, người bạn, bằng hữu", "friend, buddy, companion", "tomodachi,ともだち"),
                new DictEntry("家族", "gia đình, người nhà, thân nhân", "family, household, relatives", "kazoku,かぞく"),
                new DictEntry("時間", "thời gian, giờ giấc, khoảng thời gian", "time, hour, duration", "jikan,じかん"),
                new DictEntry("仕事", "công việc, việc làm, nghề nghiệp", "work, job, occupation", "shigoto,しごと"),
                new DictEntry("天気", "thời tiết, khí hậu, tiết trời", "weather, climate, forecast", "tenki,てんき"),
                new DictEntry("図書館", "thư viện, nhà sách công cộng", "library, public library", "toshokan,としょかん"),
                new DictEntry("りんご", "quả táo, trái táo", "apple, red apple", "ringo"),
                new DictEntry("水", "nước, nước uống, nước lọc", "water, drinking water", "mizu,みず"),
                new DictEntry("山", "ngọn núi, núi non, đồi núi", "mountain, peak, hill", "yama,やま"),
                new DictEntry("海", "biển, đại dương, biển cả", "sea, ocean, coast", "umi,うみ")
        ));

        map.put("zh", List.of(
                new DictEntry("放弃", "bỏ cuộc", "give up, abandon", "fangqi"),
                new DictEntry("推迟", "trì hoãn", "postpone, put off", "tuichi"),
                new DictEntry("解决", "giải quyết", "solve, resolve", "jiejue"),
                new DictEntry("学习", "học tập", "study, learn", "xuexi"),
                new DictEntry("学校", "trường học", "school", "xuexiao"),
                new DictEntry("老师", "giáo viên", "teacher", "laoshi"),
                new DictEntry("学生", "học sinh, sinh viên", "student", "xuesheng"),
                new DictEntry("中文", "tiếng Trung", "Chinese language", "zhongwen"),
                new DictEntry("你好", "xin chào", "hello", "nihao"),
                new DictEntry("谢谢", "cảm ơn", "thank you", "xiexie"),
                new DictEntry("朋友", "bạn bè", "friend", "pengyou"),
                new DictEntry("家人", "gia đình", "family", "jiaren"),
                new DictEntry("电脑", "máy tính", "computer", "diannao"),
                new DictEntry("时间", "thời gian", "time", "shijian"),
                new DictEntry("工作", "công việc", "work, job", "gongzuo"),
                new DictEntry("苹果", "quả táo", "apple", "pingguo"),
                new DictEntry("咖啡", "cà phê", "coffee", "kafei"),
                new DictEntry("天气", "thời tiết", "weather", "tianqi"),
                new DictEntry("问题", "vấn đề, câu hỏi", "question, problem", "wenti"),
                new DictEntry("答案", "đáp án", "answer", "daan"),
                new DictEntry("知识", "kiến thức", "knowledge", "zhishi"),
                new DictEntry("方法", "phương pháp", "method", "fangfa"),
                new DictEntry("成功", "thành công", "success", "chenggong"),
                new DictEntry("努力", "nỗ lực", "work hard, effort", "nuli"),
                new DictEntry("图书馆", "thư viện", "library", "tushuguan")
        ));

        map.put("ko", List.of(
                new DictEntry("공부", "học tập", "study", "gongbu"),
                new DictEntry("학교", "trường học", "school", "hakgyo"),
                new DictEntry("선생님", "giáo viên", "teacher", "seonsaengnim"),
                new DictEntry("학생", "học sinh, sinh viên", "student", "haksaeng"),
                new DictEntry("한국어", "tiếng Hàn", "Korean language", "hangugeo"),
                new DictEntry("안녕하세요", "xin chào", "hello", "annyeonghaseyo"),
                new DictEntry("감사합니다", "cảm ơn", "thank you", "gamsahamnida"),
                new DictEntry("친구", "bạn bè", "friend", "chingu"),
                new DictEntry("가족", "gia đình", "family", "gajok"),
                new DictEntry("컴퓨터", "máy tính", "computer", "keompyuteo"),
                new DictEntry("시간", "thời gian", "time", "sigan"),
                new DictEntry("도서관", "thư viện", "library", "doseogwan"),
                new DictEntry("사과", "quả táo", "apple", "sagwa"),
                new DictEntry("커피", "cà phê", "coffee", "keopi"),
                new DictEntry("날씨", "thời tiết", "weather", "nalssi"),
                new DictEntry("사랑", "tình yêu", "love", "sarang"),
                new DictEntry("행복", "hạnh phúc", "happiness", "haengbok"),
                new DictEntry("노력", "nỗ lực", "effort", "noryeok"),
                new DictEntry("성공", "thành công", "success", "seonggong"),
                new DictEntry("문제", "vấn đề, câu hỏi", "problem, question", "munje"),
                new DictEntry("이해", "hiểu biết", "understanding", "ihae")
        ));

        map.put("fr", List.of(
                new DictEntry("bonjour", "xin chào", "hello", ""),
                new DictEntry("merci", "cảm ơn", "thank you", ""),
                new DictEntry("école", "trường học", "school", "ecole"),
                new DictEntry("étudiant", "sinh viên", "student", "etudiant"),
                new DictEntry("professeur", "giáo viên", "teacher, professor", ""),
                new DictEntry("ordinateur", "máy tính", "computer", ""),
                new DictEntry("apprentissage", "việc học tập", "learning", ""),
                new DictEntry("connaissance", "kiến thức", "knowledge", ""),
                new DictEntry("langue", "ngôn ngữ", "language", ""),
                new DictEntry("bibliothèque", "thư viện", "library", "bibliotheque"),
                new DictEntry("famille", "gia đình", "family", ""),
                new DictEntry("ami", "bạn bè", "friend", ""),
                new DictEntry("temps", "thời gian, thời tiết", "time, weather", ""),
                new DictEntry("travail", "công việc", "work", ""),
                new DictEntry("pomme", "quả táo", "apple", ""),
                new DictEntry("café", "cà phê", "coffee", "cafe"),
                new DictEntry("montagne", "ngọn núi", "mountain", ""),
                new DictEntry("science", "khoa học", "science", ""),
                new DictEntry("histoire", "lịch sử", "history", ""),
                new DictEntry("comprendre", "hiểu", "understand", ""),
                new DictEntry("abandonner", "bỏ cuộc", "give up", ""),
                new DictEntry("résoudre", "giải quyết", "solve", "resoudre")
        ));

        map.put("de", List.of(
                new DictEntry("Hallo", "xin chào", "hello", ""),
                new DictEntry("Danke", "cảm ơn", "thank you", ""),
                new DictEntry("Schule", "trường học", "school", ""),
                new DictEntry("Student", "sinh viên", "student", ""),
                new DictEntry("Lehrer", "giáo viên", "teacher", ""),
                new DictEntry("Computer", "máy tính", "computer", ""),
                new DictEntry("Lernen", "học tập", "learning", ""),
                new DictEntry("Wissen", "kiến thức", "knowledge", ""),
                new DictEntry("Sprache", "ngôn ngữ", "language", ""),
                new DictEntry("Bibliothek", "thư viện", "library", ""),
                new DictEntry("Familie", "gia đình", "family", ""),
                new DictEntry("Freund", "bạn bè", "friend", ""),
                new DictEntry("Zeit", "thời gian", "time", ""),
                new DictEntry("Arbeit", "công việc", "work", ""),
                new DictEntry("Apfel", "quả táo", "apple", ""),
                new DictEntry("Kaffee", "cà phê", "coffee", ""),
                new DictEntry("Berg", "ngọn núi", "mountain", ""),
                new DictEntry("Wissenschaft", "khoa học", "science", ""),
                new DictEntry("Geschichte", "lịch sử", "history", ""),
                new DictEntry("verstehen", "hiểu", "understand", ""),
                new DictEntry("aufgeben", "bỏ cuộc", "give up", ""),
                new DictEntry("lösen", "giải quyết", "solve", "losen")
        ));

        map.put("es", List.of(
                new DictEntry("hola", "xin chào", "hello", ""),
                new DictEntry("gracias", "cảm ơn", "thank you", ""),
                new DictEntry("escuela", "trường học", "school", ""),
                new DictEntry("estudiante", "sinh viên", "student", ""),
                new DictEntry("profesor", "giáo viên", "teacher", ""),
                new DictEntry("computadora", "máy tính", "computer", ""),
                new DictEntry("aprendizaje", "việc học tập", "learning", ""),
                new DictEntry("conocimiento", "kiến thức", "knowledge", ""),
                new DictEntry("idioma", "ngôn ngữ", "language", ""),
                new DictEntry("biblioteca", "thư viện", "library", ""),
                new DictEntry("familia", "gia đình", "family", ""),
                new DictEntry("amigo", "bạn bè", "friend", ""),
                new DictEntry("tiempo", "thời gian, thời tiết", "time, weather", ""),
                new DictEntry("trabajo", "công việc", "work", ""),
                new DictEntry("manzana", "quả táo", "apple", ""),
                new DictEntry("café", "cà phê", "coffee", "cafe"),
                new DictEntry("montaña", "ngọn núi", "mountain", "montana"),
                new DictEntry("ciencia", "khoa học", "science", ""),
                new DictEntry("historia", "lịch sử", "history", ""),
                new DictEntry("entender", "hiểu", "understand", ""),
                new DictEntry("rendirse", "bỏ cuộc", "give up", ""),
                new DictEntry("resolver", "giải quyết", "solve", "")
        ));

        return map;
    }
}
