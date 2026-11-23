package com.elearning.module.study.config;

import com.elearning.module.study.fsrs.FsrsScheduler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Spring wiring for the pure-Java FSRS-4.5 scheduler engine.
 */
@Configuration
public class StudyConfig {

    @Bean
    public FsrsScheduler fsrsScheduler() {
        return new FsrsScheduler();
    }
}
