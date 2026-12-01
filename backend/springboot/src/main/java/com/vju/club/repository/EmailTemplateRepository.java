package com.vju.club.repository;

import com.vju.club.entity.EmailTemplate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EmailTemplateRepository extends JpaRepository<EmailTemplate, UUID> {
    List<EmailTemplate> findByClubIdIsNull();

    List<EmailTemplate> findByClubId(UUID clubId);

    Optional<EmailTemplate> findByTemplateKeyAndClubIdIsNull(String templateKey);

    Optional<EmailTemplate> findByTemplateKeyAndClubId(String templateKey, UUID clubId);
}
