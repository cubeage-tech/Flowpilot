package com.flowpilot.flowpilot.security;

import com.flowpilot.flowpilot.common.repository.UserRepository;
import com.flowpilot.flowpilot.superadmin.repository.SuperAdminUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserDetailsServiceImpl implements UserDetailsService {

    private final UserRepository userRepository;
    private final SuperAdminUserRepository superAdminUserRepository;

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        if (email == null || email.isBlank()) {
            throw new UsernameNotFoundException("User email is required");
        }
        var user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + email));

        boolean enabled = superAdminUserRepository.findByEmailIgnoreCase(user.getEmail())
                .map(sa -> Boolean.TRUE.equals(sa.getActive()) && !"INACTIVE".equalsIgnoreCase(sa.getStatus()))
                .orElse(true);

        String canonicalRole = RoleNormalizer.normalize(user.getRole());

        return org.springframework.security.core.userdetails.User.withUsername(user.getEmail())
                .password(user.getPassword())
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_" + canonicalRole)))
                .disabled(!enabled)
                .build();
    }
}
