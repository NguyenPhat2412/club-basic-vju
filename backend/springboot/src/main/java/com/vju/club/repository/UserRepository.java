package com.vju.club.repository;

import com.vju.club.entity.User;
import com.vju.club.enums.UserStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID>, JpaSpecificationExecutor<User> {
    @Query("SELECT u FROM User u WHERE lower(u.email) = lower(:email)")
    Optional<User> findByEmailIgnoreCase(@Param("email") String email);

    @Query("SELECT u FROM User u WHERE lower(u.studentCode) = lower(:studentCode)")
    Optional<User> findByStudentCodeIgnoreCase(@Param("studentCode") String studentCode);

    @Query("SELECT count(u) > 0 FROM User u WHERE lower(u.email) = lower(:email)")
    boolean existsByEmailIgnoreCase(@Param("email") String email);

    @Query("SELECT count(u) > 0 FROM User u WHERE lower(u.studentCode) = lower(:studentCode)")
    boolean existsByStudentCodeIgnoreCase(@Param("studentCode") String studentCode);

    boolean existsByIdAndStatus(UUID id, UserStatus status);

    long countByStatus(UserStatus status);

    @Query("SELECT u.id FROM User u WHERE u.status = com.vju.club.enums.UserStatus.ACTIVE AND u.anonymizedAt IS NULL")
    java.util.List<UUID> findAllActiveUserIds();

    @Query("SELECT u.status AS status, u.requiresPasswordChange AS requiresPasswordChange FROM User u WHERE u.id = :id")
    Optional<AccessState> findAccessState(@Param("id") UUID id);

    interface AccessState {
        UserStatus getStatus();

        boolean getRequiresPasswordChange();
    }
}
