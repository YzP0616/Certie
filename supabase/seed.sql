-- =============================================================================
-- Certie: Online Certification Monitoring System
-- Seed Data: 5 Certifications & 50 Real Multiple-Choice Questions (10 each)
-- =============================================================================

CREATE OR REPLACE FUNCTION public._seed_question(
  p_cert_id UUID,
  p_order INTEGER,
  p_category TEXT,
  p_question_text TEXT,
  p_opt_a TEXT,
  p_opt_b TEXT,
  p_opt_c TEXT,
  p_opt_d TEXT,
  p_correct_label TEXT
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_q_id UUID;
  v_opt_a_id UUID;
  v_opt_b_id UUID;
  v_opt_c_id UUID;
  v_opt_d_id UUID;
  v_correct_id UUID;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.questions
    WHERE certification_id = p_cert_id AND question_order = p_order
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.questions (certification_id, question_text, category, question_order)
  VALUES (p_cert_id, p_question_text, p_category, p_order)
  RETURNING id INTO v_q_id;

  INSERT INTO public.question_options (question_id, option_label, option_text)
  VALUES (v_q_id, 'A', p_opt_a) RETURNING id INTO v_opt_a_id;

  INSERT INTO public.question_options (question_id, option_label, option_text)
  VALUES (v_q_id, 'B', p_opt_b) RETURNING id INTO v_opt_b_id;

  INSERT INTO public.question_options (question_id, option_label, option_text)
  VALUES (v_q_id, 'C', p_opt_c) RETURNING id INTO v_opt_c_id;

  INSERT INTO public.question_options (question_id, option_label, option_text)
  VALUES (v_q_id, 'D', p_opt_d) RETURNING id INTO v_opt_d_id;

  v_correct_id := CASE p_correct_label
    WHEN 'A' THEN v_opt_a_id
    WHEN 'B' THEN v_opt_b_id
    WHEN 'C' THEN v_opt_c_id
    WHEN 'D' THEN v_opt_d_id
    ELSE v_opt_a_id
  END;

  INSERT INTO public.question_answer_keys (question_id, correct_option_id)
  VALUES (v_q_id, v_correct_id);
END;
$$;

DO $$
DECLARE
  v_cyber_id UUID;
  v_net_id UUID;
  v_it_id UUID;
  v_hw_id UUID;
  v_db_id UUID;
BEGIN
  -- 1. Cybersecurity Fundamentals
  INSERT INTO public.certifications (title, description, duration_minutes, total_questions)
  VALUES (
    'Cybersecurity Fundamentals',
    'Core concepts in threat prevention, encryption, firewalls, malware defense, phishing awareness, and secure systems.',
    30,
    10
  )
  ON CONFLICT (title) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO v_cyber_id;

  -- 2. Networking Fundamentals
  INSERT INTO public.certifications (title, description, duration_minutes, total_questions)
  VALUES (
    'Networking Fundamentals',
    'OSI model, TCP/IP addressing, DNS, routing, switching, wireless security, and network troubleshooting.',
    30,
    10
  )
  ON CONFLICT (title) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO v_net_id;

  -- 3. Information Technology Essentials
  INSERT INTO public.certifications (title, description, duration_minutes, total_questions)
  VALUES (
    'Information Technology Essentials',
    'Essential IT competencies spanning operating systems, safe browsing, identity security, backup strategies, and cloud basics.',
    30,
    10
  )
  ON CONFLICT (title) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO v_it_id;

  -- 4. Computer Hardware and Troubleshooting
  INSERT INTO public.certifications (title, description, duration_minutes, total_questions)
  VALUES (
    'Computer Hardware and Troubleshooting',
    'System architecture, POST diagnostics, storage interfaces, power delivery, thermal management, and hardware security.',
    30,
    10
  )
  ON CONFLICT (title) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO v_hw_id;

  -- 5. Database Management Fundamentals
  INSERT INTO public.certifications (title, description, duration_minutes, total_questions)
  VALUES (
    'Database Management Fundamentals',
    'Relational modeling, SQL querying, normalization, ACID transactions, indexing, and database access security.',
    30,
    10
  )
  ON CONFLICT (title) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO v_db_id;

  -- ===========================================================================
  -- CERTIFICATION 1: Cybersecurity Fundamentals (covers all 10 required topics)
  -- ===========================================================================
  PERFORM public._seed_question(v_cyber_id, 1, 'Cybersecurity Fundamentals',
    'Which three core principles make up the CIA Triad in information security?',
    'Confidentiality, Integrity, and Availability',
    'Control, Inspection, and Authentication',
    'Cryptography, Identity, and Auditing',
    'Compliance, Isolation, and Authorization',
    'A');

  PERFORM public._seed_question(v_cyber_id, 2, 'Networking',
    'Which network protocol provides encrypted remote terminal access over TCP port 22, replacing unencrypted Telnet?',
    'FTP',
    'SSH',
    'SNMP',
    'HTTP',
    'B');

  PERFORM public._seed_question(v_cyber_id, 3, 'Phishing',
    'An attacker sends a fraudulent email disguised as a bank alert urging the recipient to verify their account on a lookalike domain. Which attack is this?',
    'DDoS amplification',
    'ARP spoofing',
    'Phishing',
    'Buffer overflow',
    'C');

  PERFORM public._seed_question(v_cyber_id, 4, 'Password Security',
    'Which practice most effectively strengthens user authentication even if a password is leaked in a data breach?',
    'Using the same complex password across all sites',
    'Writing passwords in a browser bookmark note',
    'Enabling Multi-Factor Authentication (MFA)',
    'Shortening passwords to 6 characters for easier recall',
    'C');

  PERFORM public._seed_question(v_cyber_id, 5, 'Malware',
    'Which type of malware encrypts a victim''s files and demands payment in exchange for the decryption key?',
    'Adware',
    'Ransomware',
    'Keylogger',
    'Rootkit',
    'B');

  PERFORM public._seed_question(v_cyber_id, 6, 'Firewalls',
    'What is the primary security function of a stateful packet-filtering firewall?',
    'Scanning RAM modules for physical defects',
    'Monitoring active connection states and allowing or blocking traffic based on rules',
    'Encrypting local hard disk partitions at boot',
    'Generating SSL certificates for internal printers',
    'B');

  PERFORM public._seed_question(v_cyber_id, 7, 'Encryption',
    'In asymmetric (public-key) encryption, which key is used to encrypt a message so that only the intended recipient can decrypt it?',
    'The sender''s private key',
    'The recipient''s public key',
    'A shared symmetric session key stored in plaintext',
    'The DNS resolver''s root key',
    'B');

  PERFORM public._seed_question(v_cyber_id, 8, 'Operating Systems',
    'Why should daily computing tasks be performed using a standard user account rather than an Administrator or root account?',
    'Standard accounts run CPU instructions faster',
    'Standard accounts disable network interfaces automatically',
    'It enforces the principle of least privilege and limits malware impact',
    'Operating system updates only install on standard accounts',
    'C');

  PERFORM public._seed_question(v_cyber_id, 9, 'Database Security',
    'Which coding technique is the primary defense against SQL injection vulnerabilities in database-backed applications?',
    'Parameterized queries (prepared statements)',
    'Storing database passwords in client-side JavaScript',
    'Disabling database indexes on user tables',
    'Concatenating raw user input directly into SQL strings',
    'A');

  PERFORM public._seed_question(v_cyber_id, 10, 'Safe Browsing',
    'What does the padlock icon and HTTPS protocol in a modern web browser verify?',
    'That the website is free from all malware and scams',
    'That traffic between the browser and the server is encrypted in transit via TLS',
    'That the website does not collect cookies or analytics',
    'That your local operating system firewall is turned off',
    'B');

  -- ===========================================================================
  -- CERTIFICATION 2: Networking Fundamentals
  -- ===========================================================================
  PERFORM public._seed_question(v_net_id, 1, 'Networking',
    'At which layer of the OSI model do routers forward packets using logical IP addresses?',
    'Layer 1 – Physical',
    'Layer 2 – Data Link',
    'Layer 3 – Network',
    'Layer 4 – Transport',
    'C');

  PERFORM public._seed_question(v_net_id, 2, 'Networking',
    'Which protocol automatically assigns IP addresses, subnet masks, and default gateways to client devices on a LAN?',
    'DNS',
    'DHCP',
    'ICMP',
    'SMTP',
    'B');

  PERFORM public._seed_question(v_net_id, 3, 'Networking',
    'What is the default subnet mask for a /24 IPv4 network?',
    '255.0.0.0',
    '255.255.0.0',
    '255.255.255.0',
    '255.255.255.252',
    'C');

  PERFORM public._seed_question(v_net_id, 4, 'Networking',
    'Which TCP/IP transport protocol guarantees ordered, reliable delivery using acknowledgments and retransmissions?',
    'UDP',
    'TCP',
    'ARP',
    'ICMP',
    'B');

  PERFORM public._seed_question(v_net_id, 5, 'Networking',
    'Which command-line utility tests basic IP reachability and measures round-trip latency using ICMP Echo Requests?',
    'ping',
    'ipconfig',
    'netstat',
    'nslookup',
    'A');

  PERFORM public._seed_question(v_net_id, 6, 'Safe Browsing',
    'What is the role of the Domain Name System (DNS) when you enter a web address into your browser?',
    'Compressing HTML pages for faster rendering',
    'Translating human-readable domain names into IP addresses',
    'Blocking unauthorized USB drives on the host',
    'Assigning MAC addresses to network interface cards',
    'B');

  PERFORM public._seed_question(v_net_id, 7, 'Firewalls',
    'Which TCP port is the standard well-known port for HTTPS encrypted web traffic?',
    '80',
    '21',
    '443',
    '3389',
    'C');

  PERFORM public._seed_question(v_net_id, 8, 'Encryption',
    'Which wireless security protocol replaced WEP and WPA2 to provide stronger protection with SAE (Simultaneous Authentication of Equals)?',
    'WPA3',
    'TKIP',
    'PPTP',
    'Telnet',
    'A');

  PERFORM public._seed_question(v_net_id, 9, 'Networking',
    'Which IPv4 address range is reserved for private internal networks according to RFC 1918?',
    '8.8.8.0/24',
    '192.168.0.0/16',
    '1.1.1.0/24',
    '172.32.0.0/16',
    'B');

  PERFORM public._seed_question(v_net_id, 10, 'Cybersecurity Fundamentals',
    'How does network segmentation using VLANs improve enterprise network security?',
    'It increases wireless transmit power across buildings',
    'It eliminates the need for network switches',
    'It isolates broadcast domains and limits lateral movement between departments',
    'It converts IPv4 addresses into MAC addresses automatically',
    'C');

  -- ===========================================================================
  -- CERTIFICATION 3: Information Technology Essentials
  -- ===========================================================================
  PERFORM public._seed_question(v_it_id, 1, 'Operating Systems',
    'Which component of an operating system directly manages CPU scheduling, memory allocation, and hardware communication?',
    'The Web Browser',
    'The Kernel',
    'The File Explorer',
    'The Print Spooler',
    'B');

  PERFORM public._seed_question(v_it_id, 2, 'Cybersecurity Fundamentals',
    'Following the 3-2-1 backup rule, how should critical organizational data be backed up?',
    '3 copies total, on 2 different media types, with 1 copy stored offsite',
    '3 external drives stored in the same server rack',
    '2 copies on the same SSD partition and 1 printed copy',
    '1 local copy updated every 2 to 3 years',
    'A');

  PERFORM public._seed_question(v_it_id, 3, 'Password Security',
    'What is the recommended way to maintain unique, high-entropy passwords across dozens of online services?',
    'Reusing one 8-character password with a different trailing digit',
    'Using a reputable encrypted password manager',
    'Saving passwords in a shared spreadsheet',
    'Using your student ID and birth year',
    'B');

  PERFORM public._seed_question(v_it_id, 4, 'Safe Browsing',
    'Which browser security feature isolates tabs and extensions into separate OS processes to limit the impact of exploits?',
    'Tab bookmarking',
    'Process sandboxing',
    'Auto-fill history',
    'Pop-up zooming',
    'B');

  PERFORM public._seed_question(v_it_id, 5, 'Phishing',
    'Before clicking a link in an unexpected message asking for login credentials, what is the safest verification step?',
    'Click the link in incognito mode and enter a fake password first',
    'Reply to the sender asking if the email is legitimate',
    'Navigate independently to the official website using a known bookmark or URL',
    'Forward the link to classmates to see if it opens for them',
    'C');

  PERFORM public._seed_question(v_it_id, 6, 'Malware',
    'Why is applying operating system and application security patches promptly essential in IT operations?',
    'Patches increase screen brightness automatically',
    'Patches remediate known software vulnerabilities before attackers exploit them',
    'Patches permanently disable Wi-Fi adapters',
    'Patches delete all temporary user documents',
    'B');

  PERFORM public._seed_question(v_it_id, 7, 'Operating Systems',
    'Which file system is the default native file system for modern Windows installations, supporting permissions and journaling?',
    'FAT16',
    'NTFS',
    'ISO 9660',
    'exFAT-only',
    'B');

  PERFORM public._seed_question(v_it_id, 8, 'Encryption',
    'What does full-disk encryption (such as BitLocker or FileVault) primarily protect against?',
    'Phishing emails sent to a webmail inbox',
    'Unauthorized reading of stored data if a laptop or drive is lost or stolen',
    'Slow ISP download speeds during peak hours',
    'DDoS attacks targeting public web servers',
    'B');

  PERFORM public._seed_question(v_it_id, 9, 'Networking',
    'Which cloud service model provides ready-to-use software applications delivered directly over a web browser (e.g., email or LMS)?',
    'IaaS (Infrastructure as a Service)',
    'PaaS (Platform as a Service)',
    'SaaS (Software as a Service)',
    'BIOS (Basic Input/Output System)',
    'C');

  PERFORM public._seed_question(v_it_id, 10, 'Database Security',
    'Which principle states that users should only be granted the minimum access permissions required to perform their job duties?',
    'Principle of Least Privilege',
    'Security through Obscurity',
    'Open Access Default',
    'Single-Point Failure',
    'A');

  -- ===========================================================================
  -- CERTIFICATION 4: Computer Hardware and Troubleshooting
  -- ===========================================================================
  PERFORM public._seed_question(v_hw_id, 1, 'Operating Systems',
    'What diagnostic routine runs immediately after powering on a computer to verify essential hardware like CPU, RAM, and GPU?',
    'Defragmentation',
    'POST (Power-On Self-Test)',
    'DNS Resolution',
    'Disk Cleanup',
    'B');

  PERFORM public._seed_question(v_hw_id, 2, 'Cybersecurity Fundamentals',
    'Which dedicated hardware security chip on a motherboard stores cryptographic keys and supports BitLocker and secure boot?',
    'CMOS Battery',
    'TPM (Trusted Platform Module)',
    'VRM Heatsink',
    'PCIe Riser',
    'B');

  PERFORM public._seed_question(v_hw_id, 3, 'Operating Systems',
    'Which type of memory loses all stored data when electrical power is removed from the computer?',
    'NVMe SSD',
    'Volatile RAM (DRAM)',
    'ROM / SPI Flash',
    'Optical Blu-ray',
    'B');

  PERFORM public._seed_question(v_hw_id, 4, 'Operating Systems',
    'Which storage interface protocol uses PCIe lanes directly to deliver significantly higher throughput than legacy SATA III?',
    'IDE / PATA',
    'NVMe',
    'USB 1.1',
    'PS/2',
    'B');

  PERFORM public._seed_question(v_hw_id, 5, 'Cybersecurity Fundamentals',
    'When servicing internal desktop components, what precaution prevents Electrostatic Discharge (ESD) damage?',
    'Working on thick carpet while wearing wool socks',
    'Using an anti-static wrist strap grounded to the chassis or mat',
    'Keeping the power supply switched on during RAM installation',
    'Applying thermal paste onto PCIe slot pins',
    'B');

  PERFORM public._seed_question(v_hw_id, 6, 'Operating Systems',
    'A workstation unexpectedly shuts down under heavy CPU load and BIOS logs show temperatures exceeding 100°C. What is the most likely cause?',
    'An expired browser SSL certificate',
    'Failed cooling fan or dried/improperly seated CPU thermal interface',
    'Incorrect DNS server entry',
    'Full Recycle Bin on the secondary drive',
    'B');

  PERFORM public._seed_question(v_hw_id, 7, 'Operating Systems',
    'Which firmware interface replaced legacy 16-bit BIOS to support GPT disks larger than 2 TB, Secure Boot, and faster initialization?',
    'UEFI',
    'MBR',
    'IRQ',
    'DMA',
    'A');

  PERFORM public._seed_question(v_hw_id, 8, 'Networking',
    'A desktop computer shows "No Network Cable Unplugged" and the NIC link LED is completely off despite a plugged-in Ethernet cable. Which is the best first troubleshooting step?',
    'Reinstall the operating system immediately',
    'Test with a known-good Ethernet patch cable and verify the switch/wall port',
    'Replace the CPU thermal paste',
    'Clear browser cookies and cache',
    'B');

  PERFORM public._seed_question(v_hw_id, 9, 'Operating Systems',
    'Which RAID level mirrors data identically across two drives to provide fault tolerance against a single drive failure?',
    'RAID 0',
    'RAID 1',
    'JBOD',
    'RAMDisk',
    'B');

  PERFORM public._seed_question(v_hw_id, 10, 'Malware',
    'Why does UEFI Secure Boot help protect a workstation before the operating system even loads?',
    'It increases RAM clock frequency automatically',
    'It verifies cryptographic signatures of bootloaders to block bootkit malware',
    'It disables all USB keyboards permanently',
    'It compresses system logs into ZIP archives',
    'B');

  -- ===========================================================================
  -- CERTIFICATION 5: Database Management Fundamentals
  -- ===========================================================================
  PERFORM public._seed_question(v_db_id, 1, 'Database Security',
    'In a relational database, what is the purpose of a Primary Key?',
    'To encrypt every text column automatically',
    'To uniquely identify each row within a table',
    'To store backup copies of deleted records',
    'To connect to an external SMTP mail server',
    'B');

  PERFORM public._seed_question(v_db_id, 2, 'Database Security',
    'Which constraint enforces referential integrity between a child table and a parent table?',
    'CHECK constraint',
    'FOREIGN KEY constraint',
    'DEFAULT constraint',
    'ORDER BY clause',
    'B');

  PERFORM public._seed_question(v_db_id, 3, 'Database Security',
    'In database transactions, what do the ACID properties stand for?',
    'Access, Control, Index, Data',
    'Atomicity, Consistency, Isolation, Durability',
    'Authentication, Compression, Integrity, Distribution',
    'Availability, Caching, Inheritance, Deletion',
    'B');

  PERFORM public._seed_question(v_db_id, 4, 'Database Security',
    'What is the primary goal of database normalization (such as 1NF, 2NF, and 3NF)?',
    'To duplicate customer addresses in every table',
    'To reduce data redundancy and prevent update, insert, and delete anomalies',
    'To remove all primary keys from relational schemas',
    'To convert SQL tables into plain CSV files',
    'B');

  PERFORM public._seed_question(v_db_id, 5, 'Database Security',
    'Which SQL statement retrieves rows from a table without modifying stored data?',
    'DELETE',
    'UPDATE',
    'SELECT',
    'DROP',
    'C');

  PERFORM public._seed_question(v_db_id, 6, 'Database Security',
    'How does Row Level Security (RLS) in PostgreSQL strengthen multi-tenant and academic exam backends?',
    'It encrypts the monitor display output',
    'It enforces per-row access policies directly at the database engine layer',
    'It automatically rewrites React frontend components',
    'It replaces all foreign keys with JSON strings',
    'B');

  PERFORM public._seed_question(v_db_id, 7, 'Database Security',
    'Why should sensitive database credentials like a Supabase service-role key never be bundled into a Chrome extension or frontend client?',
    'Frontend clients cannot parse UUID strings',
    'Anyone inspecting the client bundle could extract the key and bypass RLS protections',
    'Service-role keys only work over FTP connections',
    'Chrome extensions block all HTTPS requests containing headers',
    'B');

  PERFORM public._seed_question(v_db_id, 8, 'Encryption',
    'How should user passwords be stored in a relational authentication table?',
    'In plaintext for fast equality checks',
    'Encoded only with Base64',
    'Salted and hashed using a slow adaptive algorithm like bcrypt or Argon2',
    'Stored in a public READ-ALL table column',
    'C');

  PERFORM public._seed_question(v_db_id, 9, 'Database Security',
    'What is the primary trade-off of adding many B-tree indexes to a heavily write-intensive database table?',
    'SELECT queries become impossible to execute',
    'Read lookups speed up, but INSERT/UPDATE/DELETE operations incur extra index maintenance overhead',
    'Foreign keys stop enforcing integrity',
    'Database backups become unreadable',
    'B');

  PERFORM public._seed_question(v_db_id, 10, 'Cybersecurity Fundamentals',
    'Why is an append-only audit log table (such as violation_logs) important in an examination monitoring system?',
    'It allows students to edit their timestamps after submitting',
    'It preserves a chronological, tamper-evident trail of session events for instructor review',
    'It reduces browser memory consumption during CSS animations',
    'It eliminates the need for timestamps',
    'B');
END $$;

DROP FUNCTION IF EXISTS public._seed_question(UUID, INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
