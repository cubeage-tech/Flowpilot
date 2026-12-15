package com.flowpilot.flowpilot.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements CommandLineRunner {

    @Override
    public void run(String... args) {
        // Default demo/seeded user creation disabled so only real database users are used.
    }
}
