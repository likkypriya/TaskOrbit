-- =====================================================================
-- Task Management System - MySQL schema
-- Run with: mysql -u root -p < database/schema.sql
-- (or `python backend/manage.py init-db`)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS tms
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tms;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS attachments;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS project_teams;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS team_members;
DROP TABLE IF EXISTS teams;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------
CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin', 'project_lead', 'team_member', 'manager') NOT NULL DEFAULT 'team_member',
  account_status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  job_title     VARCHAR(120) NULL,
  phone         VARCHAR(40) NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role),
  KEY idx_users_status (account_status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- teams
-- ---------------------------------------------------------------------
CREATE TABLE teams (
  team_id     INT AUTO_INCREMENT PRIMARY KEY,
  team_name   VARCHAR(120) NOT NULL,
  description TEXT NULL,
  lead_id     INT NULL,
  created_by  INT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_teams_name (team_name),
  CONSTRAINT fk_teams_lead FOREIGN KEY (lead_id) REFERENCES users (user_id) ON DELETE SET NULL,
  CONSTRAINT fk_teams_creator FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- team_members
-- ---------------------------------------------------------------------
CREATE TABLE team_members (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  team_id  INT NOT NULL,
  user_id  INT NOT NULL,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_student (team_id, user_id),
  KEY idx_team_members_user (user_id),
  CONSTRAINT fk_team_members_team FOREIGN KEY (team_id) REFERENCES teams (team_id) ON DELETE CASCADE,
  CONSTRAINT fk_team_members_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------
CREATE TABLE projects (
  project_id   INT AUTO_INCREMENT PRIMARY KEY,
  project_name VARCHAR(160) NOT NULL,
  description  TEXT NULL,
  manager_id   INT NULL,
  start_date   DATE NULL,
  deadline     DATE NULL,
  status       ENUM('planning', 'active', 'on_hold', 'completed') NOT NULL DEFAULT 'planning',
  created_by   INT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_projects_manager (manager_id),
  KEY idx_projects_status (status),
  CONSTRAINT fk_projects_manager FOREIGN KEY (manager_id) REFERENCES users (user_id) ON DELETE SET NULL,
  CONSTRAINT fk_projects_creator FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- project_teams
-- ---------------------------------------------------------------------
CREATE TABLE project_teams (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  team_id    INT NOT NULL,
  UNIQUE KEY uq_project_team (project_id, team_id),
  KEY idx_project_teams_team (team_id),
  CONSTRAINT fk_project_teams_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE,
  CONSTRAINT fk_project_teams_team FOREIGN KEY (team_id) REFERENCES teams (team_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------
CREATE TABLE tasks (
  task_id     INT AUTO_INCREMENT PRIMARY KEY,
  project_id  INT NOT NULL,
  assigned_to INT NULL,
  created_by  INT NULL,
  title       VARCHAR(200) NOT NULL,
  description TEXT NULL,
  priority    ENUM('High', 'Medium', 'Low') NOT NULL DEFAULT 'Medium',
  status      ENUM('To Do', 'In Progress', 'Under Review', 'Completed') NOT NULL DEFAULT 'To Do',
  start_date  DATE NULL,
  deadline    DATE NULL,
  completed_at DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_tasks_project (project_id),
  KEY idx_tasks_assignee (assigned_to),
  KEY idx_tasks_status (status),
  KEY idx_tasks_deadline (deadline),
  KEY idx_tasks_priority (priority),
  CONSTRAINT fk_tasks_project FOREIGN KEY (project_id) REFERENCES projects (project_id) ON DELETE CASCADE,
  CONSTRAINT fk_tasks_assignee FOREIGN KEY (assigned_to) REFERENCES users (user_id) ON DELETE SET NULL,
  CONSTRAINT fk_tasks_creator FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- comments
-- ---------------------------------------------------------------------
CREATE TABLE comments (
  comment_id   INT AUTO_INCREMENT PRIMARY KEY,
  task_id      INT NOT NULL,
  user_id      INT NULL,
  comment_text TEXT NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_comments_task (task_id),
  CONSTRAINT fk_comments_task FOREIGN KEY (task_id) REFERENCES tasks (task_id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- attachments
-- ---------------------------------------------------------------------
CREATE TABLE attachments (
  attachment_id INT AUTO_INCREMENT PRIMARY KEY,
  task_id       INT NOT NULL,
  uploaded_by   INT NULL,
  file_name     VARCHAR(255) NOT NULL,
  file_path     VARCHAR(500) NOT NULL,
  file_size     INT NOT NULL DEFAULT 0,
  file_type     VARCHAR(120) NULL,
  uploaded_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_attachments_task (task_id),
  CONSTRAINT fk_attachments_task FOREIGN KEY (task_id) REFERENCES tasks (task_id) ON DELETE CASCADE,
  CONSTRAINT fk_attachments_user FOREIGN KEY (uploaded_by) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  notification_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT NOT NULL,
  message         VARCHAR(500) NOT NULL,
  link            VARCHAR(255) NULL,
  is_read         TINYINT(1) NOT NULL DEFAULT 0,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notifications_user (user_id, is_read),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- activity_logs
-- ---------------------------------------------------------------------
CREATE TABLE activity_logs (
  activity_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NULL,
  action      VARCHAR(255) NOT NULL,
  entity_type VARCHAR(60) NULL,
  entity_id   INT NULL,
  ip_address  VARCHAR(60) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_activity_user (user_id),
  KEY idx_activity_created (created_at),
  KEY idx_activity_entity (entity_type, entity_id),
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Convenience view: task progress derived from status
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_task_progress AS
SELECT
  t.task_id,
  t.project_id,
  t.assigned_to,
  t.status,
  t.deadline,
  CASE t.status
    WHEN 'To Do' THEN 0
    WHEN 'In Progress' THEN 40
    WHEN 'Under Review' THEN 75
    WHEN 'Completed' THEN 100
  END AS progress
FROM tasks t;
