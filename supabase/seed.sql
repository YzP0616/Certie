-- =============================================================================
-- Certie: External Certification Monitoring System
-- Seed Data: Sample External Platform Assignments & Demo Enrollments
-- =============================================================================

INSERT INTO public.certifications (
  title,
  description,
  platform,
  external_url,
  allowed_domains,
  target_sections,
  monitoring_policy,
  violation_threshold,
  auto_terminate,
  deadline,
  status
)
VALUES
  (
    'Introduction to Cybersecurity (Cisco)',
    'External Cisco Networking Academy course exploring cyber threats, network defense, and security best practices.',
    'CISCO_NETACAD',
    'https://www.netacad.com/courses/introduction-to-cybersecurity',
    ARRAY['netacad.com', 'skillsforall.com', 'credly.com'],
    ARRAY['ALL', 'BSIT-3A', 'BSCS-3A'],
    'COURSE',
    10,
    false,
    now() + interval '21 days',
    'PUBLISHED'
  ),
  (
    'Cybersecurity Fundamentals (IBM SkillsBuild)',
    'IBM SkillsBuild certification track covering cryptography, security operations, and threat intelligence.',
    'IBM_SKILLSBUILD',
    'https://skillsbuild.org/students/course-catalog/cybersecurity',
    ARRAY['skillsbuild.org', 'yourlearning.ibm.com', 'credly.com'],
    ARRAY['ALL', 'BSIT-3A'],
    'ASSESSMENT',
    3,
    true,
    now() + interval '14 days',
    'PUBLISHED'
  ),
  (
    'Automation Essentials I (Workato Academy)',
    'Workato Academy external course covering recipe design, API connectors, triggers, and workflow security.',
    'WORKATO_ACADEMY',
    'https://academy.workato.com/',
    ARRAY['academy.workato.com', 'workato.com', 'verify.skilljar.com'],
    ARRAY['ALL', 'BSIT-3A', 'BSIS-3B'],
    'COURSE',
    10,
    false,
    now() + interval '30 days',
    'PUBLISHED'
  )
ON CONFLICT (title) DO UPDATE
  SET description = EXCLUDED.description,
      platform = EXCLUDED.platform,
      external_url = EXCLUDED.external_url,
      allowed_domains = EXCLUDED.allowed_domains,
      target_sections = EXCLUDED.target_sections,
      monitoring_policy = EXCLUDED.monitoring_policy,
      violation_threshold = EXCLUDED.violation_threshold,
      auto_terminate = EXCLUDED.auto_terminate,
      status = EXCLUDED.status;
