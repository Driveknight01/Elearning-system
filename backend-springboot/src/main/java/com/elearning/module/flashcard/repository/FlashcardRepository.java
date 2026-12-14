package com.elearning.module.flashcard.repository;

import com.elearning.module.flashcard.entity.Flashcard;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FlashcardRepository extends JpaRepository<Flashcard, Long> {

    List<Flashcard> findAllByFlashcardSetIdOrderByOrderIndexAsc(Long setId);

    Optional<Flashcard> findByIdAndFlashcardSetId(Long id, Long flashcardSetId);

    long countByFlashcardSetId(Long setId);

    void deleteAllByFlashcardSetId(Long setId);

    @Query("""
            SELECT f.term, f.definition, COUNT(f.id) AS freq
            FROM Flashcard f
            JOIN f.flashcardSet s
            WHERE s.deletedAt IS NULL
              AND s.visibility = com.elearning.module.flashcard.entity.Visibility.PUBLIC
              AND LOWER(s.termLang) LIKE LOWER(CONCAT(:lang, '%'))
              AND LOWER(f.term) LIKE LOWER(CONCAT(:prefix, '%'))
            GROUP BY f.term, f.definition
            ORDER BY freq DESC
            """)
    List<Object[]> findTopPublicTermSuggestions(@Param("prefix") String prefix, @Param("lang") String lang, Pageable pageable);

    @Query("""
            SELECT f.definition, f.term, COUNT(f.id) AS freq
            FROM Flashcard f
            JOIN f.flashcardSet s
            WHERE s.deletedAt IS NULL
              AND s.visibility = com.elearning.module.flashcard.entity.Visibility.PUBLIC
              AND LOWER(s.defLang) LIKE LOWER(CONCAT(:lang, '%'))
              AND LOWER(f.definition) LIKE LOWER(CONCAT(:prefix, '%'))
            GROUP BY f.definition, f.term
            ORDER BY freq DESC
            """)
    List<Object[]> findTopPublicDefinitionSuggestions(@Param("prefix") String prefix, @Param("lang") String lang, Pageable pageable);

    @Query("""
            SELECT f.definition, COUNT(f.id) AS freq
            FROM Flashcard f
            JOIN f.flashcardSet s
            WHERE s.deletedAt IS NULL
              AND s.visibility = com.elearning.module.flashcard.entity.Visibility.PUBLIC
              AND LOWER(s.termLang) LIKE LOWER(CONCAT(:termLang, '%'))
              AND LOWER(s.defLang) LIKE LOWER(CONCAT(:defLang, '%'))
              AND LOWER(TRIM(f.term)) = LOWER(TRIM(:term))
            GROUP BY f.definition
            ORDER BY freq DESC
            """)
    List<Object[]> findTopDefinitionsForExactTerm(
            @Param("term") String term,
            @Param("termLang") String termLang,
            @Param("defLang") String defLang,
            Pageable pageable
    );

    @Query("""
            SELECT f.term, COUNT(f.id) AS freq
            FROM Flashcard f
            JOIN f.flashcardSet s
            WHERE s.deletedAt IS NULL
              AND s.visibility = com.elearning.module.flashcard.entity.Visibility.PUBLIC
              AND LOWER(s.termLang) LIKE LOWER(CONCAT(:termLang, '%'))
              AND LOWER(s.defLang) LIKE LOWER(CONCAT(:defLang, '%'))
              AND LOWER(TRIM(f.definition)) = LOWER(TRIM(:definition))
            GROUP BY f.term
            ORDER BY freq DESC
            """)
    List<Object[]> findTopTermsForExactDefinition(
            @Param("definition") String definition,
            @Param("termLang") String termLang,
            @Param("defLang") String defLang,
            Pageable pageable
    );
}
