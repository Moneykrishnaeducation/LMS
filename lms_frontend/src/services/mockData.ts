import { 
  User, 
  Course, 
  CourseCategory, 
  Enrollment, 
  Quiz, 
  LiveClass, 
  Certificate, 
  Assignment, 
  PlatformStats,
  Order,
  Coupon
} from '../types';

export const mockUsers: User[] = [
  {
    id: 1,
    email: 'student@zenler.io',
    username: 'alex_student',
    first_name: 'Alex',
    last_name: 'Morgan',
    role: 'student',
    profile_image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    is_active: true,
    is_verified: true,
    is_staff: false,
    is_superuser: false,
    created_at: '2026-01-15T00:00:00Z',
  },
  {
    id: 2,
    email: 'instructor@zenler.io',
    username: 'dr_sarah',
    first_name: 'Dr. Sarah',
    last_name: 'Jenkins',
    role: 'instructor',
    profile_image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    is_active: true,
    is_verified: true,
    is_staff: true,
    is_superuser: false,
    created_at: '2025-10-10T00:00:00Z',
  },
  {
    id: 3,
    email: 'admin@zenler.io',
    username: 'admin_david',
    first_name: 'David',
    last_name: 'Chen',
    role: 'admin',
    profile_image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    is_active: true,
    is_verified: true,
    is_staff: true,
    is_superuser: true,
    created_at: '2025-05-01T00:00:00Z',
  },
  {
    id: 4,
    email: 'staff@lmsplatform.com',
    username: 'marcus_staff',
    first_name: 'Marcus',
    last_name: 'Coordinator',
    role: 'staff',
    profile_image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    is_active: true,
    is_verified: true,
    is_staff: true,
    is_superuser: false,
    created_at: '2025-06-01T00:00:00Z',
  },
  {
    id: 4,
    email: 'elena.rostova@tech.io',
    username: 'elena_r',
    first_name: 'Elena',
    last_name: 'Rostova',
    role: 'student',
    profile_image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    is_active: true,
    is_verified: true,
    is_staff: false,
    is_superuser: false,
    created_at: '2026-02-12T00:00:00Z',
  },
  {
    id: 5,
    email: 'marcus.vance@cloudcode.org',
    username: 'marcus_v',
    first_name: 'Marcus',
    last_name: 'Vance',
    role: 'instructor',
    profile_image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    is_active: true,
    is_verified: true,
    is_staff: true,
    is_superuser: false,
    created_at: '2025-11-20T00:00:00Z',
  }
];

export const mockCategories: CourseCategory[] = [
  { id: 1, name: 'Web Development', slug: 'web-dev', course_count: 14, is_active: true, image: '🌐' },
  { id: 2, name: 'Artificial Intelligence & ML', slug: 'ai-ml', course_count: 9, is_active: true, image: '🤖' },
  { id: 3, name: 'Cloud Architecture & DevOps', slug: 'cloud-devops', course_count: 8, is_active: true, image: '☁️' },
  { id: 4, name: 'UI/UX Design Systems', slug: 'ui-ux', course_count: 6, is_active: true, image: '🎨' },
  { id: 5, name: 'Cybersecurity & Auditing', slug: 'cybersecurity', course_count: 5, is_active: true, image: '🛡️' },
  { id: 6, name: 'Data Engineering & Analytics', slug: 'data-engineering', course_count: 7, is_active: true, image: '📊' },
];

export const mockCourses: Course[] = [
  {
    id: 1,
    title: 'Full-Stack React & Django REST Enterprise Mastery',
    slug: 'fullstack-react-django-enterprise-mastery',
    subtitle: 'Build scalable SaaS platforms with React 19, TypeScript, Django 5, JWT, and Postgres.',
    description: 'Master full-stack software engineering from inception to deployment. In this comprehensive course, you will develop a multi-tenant SaaS application complete with token-based authentication, relational databases, responsive Tailwind UI, and automated CI/CD pipelines.',
    thumbnail: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80',
    preview_video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    course_level: 'intermediate',
    language: 'English',
    duration_minutes: 1840,
    price: 89.99,
    discount_price: 49.99,
    access_type: 'paid',
    status: 'published',
    approval_status: 'approved',
    rating: 4.9,
    reviews_count: 342,
    students_count: 2480,
    category_id: 1,
    category: mockCategories[0],
    instructor_id: 2,
    instructor_name: 'Dr. Sarah Jenkins',
    instructor_title: 'Principal Software Architect & Google Developer Expert',
    instructor_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    what_you_will_learn: [
      'Design relational schemas and complex queries using Django ORM and PostgreSQL',
      'Construct secure RESTful APIs with Django REST Framework and SimpleJWT',
      'Build dynamic, accessible web frontends with React 19, TypeScript, and Tailwind CSS',
      'Implement state management, routing, and real-time client-server communication',
      'Deploy full-stack applications with Docker, Nginx, and cloud platforms'
    ],
    requirements: [
      'Basic knowledge of JavaScript / TypeScript',
      'Familiarity with Python syntax',
      'A computer running Windows, macOS, or Linux'
    ],
    published_at: '2026-01-10T10:00:00Z',
    sections: [
      {
        id: 101,
        course_id: 1,
        title: 'Section 1: Architecture & Environment Setup',
        sort_order: 1,
        is_published: true,
        lessons: [
          {
            id: 1001,
            section_id: 101,
            title: '1. Welcome to the Platform Architecture',
            lesson_type: 'video',
            duration_seconds: 540,
            sort_order: 1,
            is_preview: true,
            is_downloadable: false,
            is_published: true,
            is_completed: true,
            video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
            description: 'Overview of enterprise 3-tier architecture: Django backend, React frontend, and relational databases.'
          },
          {
            id: 1002,
            section_id: 101,
            title: '2. Setting Up Python & Django Rest Framework',
            lesson_type: 'video',
            duration_seconds: 780,
            sort_order: 2,
            is_preview: true,
            is_downloadable: true,
            is_published: true,
            is_completed: true,
            video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
            description: 'Install dependencies, configure settings, database credentials, and CORS policies.'
          },
          {
            id: 1003,
            section_id: 101,
            title: '3. Architectural Blueprint & Data Dictionary',
            lesson_type: 'pdf',
            duration_seconds: 300,
            sort_order: 3,
            is_preview: false,
            is_downloadable: true,
            is_published: true,
            is_completed: true,
            content: 'Download the comprehensive entity relationship diagram and system flow charts.'
          }
        ]
      },
      {
        id: 102,
        course_id: 1,
        title: 'Section 2: Authentication & JWT Security',
        sort_order: 2,
        is_published: true,
        lessons: [
          {
            id: 1004,
            section_id: 102,
            title: '4. Implementing SimpleJWT & Custom User Models',
            lesson_type: 'video',
            duration_seconds: 1120,
            sort_order: 1,
            is_preview: false,
            is_downloadable: false,
            is_published: true,
            is_completed: true,
            video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
            description: 'Subclassing AbstractBaseUser, custom token serializers, and rotating refresh tokens.'
          },
          {
            id: 1005,
            section_id: 102,
            title: '5. Frontend Auth Interceptor & Route Guards',
            lesson_type: 'video',
            duration_seconds: 960,
            sort_order: 2,
            is_preview: false,
            is_downloadable: false,
            is_published: true,
            is_completed: false,
            video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
            description: 'Axios response interceptors for automatic token refresh and protected route components.'
          },
          {
            id: 1006,
            section_id: 102,
            title: '6. Quiz: Auth & Security Knowledge Check',
            lesson_type: 'quiz',
            duration_seconds: 600,
            sort_order: 3,
            is_preview: false,
            is_downloadable: false,
            is_published: true,
            is_completed: false,
            description: 'Test your understanding of JWT expiration, rotation, and authorization headers.'
          }
        ]
      },
      {
        id: 103,
        course_id: 1,
        title: 'Section 3: Building Real-Time LMS Modules',
        sort_order: 3,
        is_published: true,
        lessons: [
          {
            id: 1007,
            section_id: 103,
            title: '7. Course Player & Progress Tracking Engine',
            lesson_type: 'video',
            duration_seconds: 1450,
            sort_order: 1,
            is_preview: false,
            is_downloadable: false,
            is_published: true,
            is_completed: false,
            video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
            description: 'Synchronizing video playback time and marking lesson completion in real-time.'
          },
          {
            id: 1008,
            section_id: 103,
            title: '8. Certificate Generation Engine (PDF & Web)',
            lesson_type: 'text',
            duration_seconds: 480,
            sort_order: 2,
            is_preview: false,
            is_downloadable: false,
            is_published: true,
            is_completed: false,
            content: 'How automated certificate generation works once a student completes 100% of coursework.'
          }
        ]
      }
    ]
  },
  {
    id: 2,
    title: 'Applied Generative AI & LLM Systems Engineering',
    slug: 'applied-generative-ai-llm-systems-engineering',
    subtitle: 'Build production-ready Retrieval Augmented Generation (RAG) and Agentic AI applications.',
    description: 'Learn how to architect, evaluate, and scale production systems powered by Large Language Models. Dive into vector databases, semantic search, agent swarms, and function calling workflows.',
    thumbnail: 'https://images.unsplash.com/photo-1677442136019-21780efad99a?w=800&auto=format&fit=crop&q=80',
    course_level: 'advanced',
    language: 'English',
    duration_minutes: 1420,
    price: 99.99,
    discount_price: 59.99,
    access_type: 'paid',
    status: 'published',
    approval_status: 'approved',
    rating: 4.95,
    reviews_count: 512,
    students_count: 3120,
    category_id: 2,
    category: mockCategories[1],
    instructor_id: 5,
    instructor_name: 'Marcus Vance',
    instructor_title: 'Lead AI Engineer & Vector Database Researcher',
    instructor_avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    what_you_will_learn: [
      'Implement multi-query semantic search and hybrid retrieval systems',
      'Optimize chunking strategies, embeddings, and reranking pipelines',
      'Deploy autonomous agentic workflows using tool calling and planning algorithms',
      'Evaluate LLM applications with deterministic scoring metrics and benchmarks'
    ],
    requirements: [
      'Intermediate Python proficiency',
      'Understanding of basic REST APIs and data structures'
    ],
    published_at: '2026-01-20T10:00:00Z',
    sections: [
      {
        id: 201,
        course_id: 2,
        title: 'Section 1: Foundations of Production RAG',
        sort_order: 1,
        is_published: true,
        lessons: [
          {
            id: 2001,
            section_id: 201,
            title: '1. Why Naive RAG Fails in Production',
            lesson_type: 'video',
            duration_seconds: 620,
            sort_order: 1,
            is_preview: true,
            is_downloadable: false,
            is_published: true,
            is_completed: false,
            video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
          },
          {
            id: 2002,
            section_id: 201,
            title: '2. Vector Embeddings, Cosine Distance & FAISS',
            lesson_type: 'video',
            duration_seconds: 880,
            sort_order: 2,
            is_preview: false,
            is_downloadable: false,
            is_published: true,
            is_completed: false,
            video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4'
          }
        ]
      }
    ]
  },
  {
    id: 3,
    title: 'Modern Cloud Architecture with Docker, K8s & AWS',
    slug: 'modern-cloud-architecture-docker-k8s-aws',
    subtitle: 'Containerize, orchestrate, and automate zero-downtime deployments with modern DevOps.',
    description: 'A hands-on deep dive into modern cloud infrastructure. Learn Docker containerization, Kubernetes cluster orchestration, Terraform infrastructure-as-code, and resilient AWS services.',
    thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=80',
    course_level: 'intermediate',
    language: 'English',
    duration_minutes: 1200,
    price: 79.99,
    discount_price: 39.99,
    access_type: 'paid',
    status: 'published',
    approval_status: 'approved',
    rating: 4.8,
    reviews_count: 189,
    students_count: 1540,
    category_id: 3,
    category: mockCategories[2],
    instructor_id: 2,
    instructor_name: 'Dr. Sarah Jenkins',
    instructor_title: 'Principal Software Architect & Google Developer Expert',
    instructor_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    published_at: '2026-02-01T10:00:00Z',
    sections: []
  },
  {
    id: 4,
    title: 'Enterprise UI/UX Design Systems & Figma Tokens',
    slug: 'enterprise-ui-ux-design-systems-figma',
    subtitle: 'Build composable, tokenized design systems that scale across multi-brand web and mobile apps.',
    description: 'Learn the atomic principles of building modern design systems in Figma. Map color tokens, spacing scales, and typography hierarchies directly into Tailwind CSS code.',
    thumbnail: 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?w=800&auto=format&fit=crop&q=80',
    course_level: 'all_levels',
    language: 'English',
    duration_minutes: 980,
    price: 69.99,
    discount_price: 29.99,
    access_type: 'paid',
    status: 'published',
    approval_status: 'approved',
    rating: 4.88,
    reviews_count: 220,
    students_count: 1890,
    category_id: 4,
    category: mockCategories[3],
    instructor_id: 5,
    instructor_name: 'Marcus Vance',
    instructor_title: 'Lead AI Engineer & Vector Database Researcher',
    instructor_avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    published_at: '2026-02-05T10:00:00Z',
    sections: []
  }
];

export const mockEnrollments: Enrollment[] = [
  {
    id: 1,
    student_id: 1,
    course_id: 1,
    course: mockCourses[0],
    enrolled_at: '2026-01-18T14:30:00Z',
    started_at: '2026-01-18T14:35:00Z',
    progress_percentage: 50.00,
    status: 'active',
    last_lesson_id: 1004
  },
  {
    id: 2,
    student_id: 1,
    course_id: 2,
    course: mockCourses[1],
    enrolled_at: '2026-02-01T09:15:00Z',
    started_at: '2026-02-01T10:00:00Z',
    progress_percentage: 15.00,
    status: 'active',
    last_lesson_id: 2001
  }
];

export const mockQuizzes: Quiz[] = [
  {
    id: 1,
    course_id: 1,
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    lesson_id: 1006,
    title: 'Django REST & JWT Architecture Assessment',
    description: 'Verify your understanding of token lifecycles, user authentication schemas, and permissions.',
    total_marks: 100,
    pass_percentage: 70,
    duration_minutes: 15,
    attempts_allowed: 3,
    questions: [
      {
        id: 1,
        quiz_id: 1,
        question_text: 'Which header format is required for authenticating requests using JWT in Django REST Framework SimpleJWT?',
        question_type: 'mcq',
        marks: 25,
        explanation: 'SimpleJWT uses standard Bearer token authorization: "Authorization: Bearer <access_token>".',
        options: [
          { id: 101, option_text: 'Authorization: Bearer <token>', is_correct: true },
          { id: 102, option_text: 'Token: JWT <token>', is_correct: false },
          { id: 103, option_text: 'X-Auth-Token: <token>', is_correct: false },
          { id: 104, option_text: 'Authentication: <token>', is_correct: false },
        ]
      },
      {
        id: 2,
        quiz_id: 1,
        question_text: 'Why should refresh tokens be kept in secure HttpOnly cookies or rotated after usage?',
        question_type: 'mcq',
        marks: 25,
        explanation: 'HttpOnly cookies prevent client-side JavaScript from accessing the token, protecting against Cross-Site Scripting (XSS).',
        options: [
          { id: 201, option_text: 'To minimize the risk of XSS token theft', is_correct: true },
          { id: 202, option_text: 'To avoid CORS headers', is_correct: false },
          { id: 203, option_text: 'Because Django doesn’t support localStorage', is_correct: false },
          { id: 204, option_text: 'To speed up SQL queries', is_correct: false },
        ]
      },
      {
        id: 3,
        quiz_id: 1,
        question_text: 'Which Django model base class allows total customization of user fields while keeping permissions?',
        question_type: 'mcq',
        marks: 25,
        explanation: 'AbstractBaseUser provides core authentication while PermissionsMixin brings groups and permissions.',
        options: [
          { id: 301, option_text: 'AbstractBaseUser + PermissionsMixin', is_correct: true },
          { id: 302, option_text: 'BaseUserManager', is_correct: false },
          { id: 303, option_text: 'SimpleUserSerializer', is_correct: false },
          { id: 304, option_text: 'GenericUserView', is_correct: false },
        ]
      },
      {
        id: 4,
        quiz_id: 1,
        question_text: 'True or False: CORS headers are enforced on the backend server, not the client browser.',
        question_type: 'true_false',
        marks: 25,
        explanation: 'False. The backend emits CORS headers, but the client web browser is what enforces access restrictions.',
        options: [
          { id: 401, option_text: 'True', is_correct: false },
          { id: 402, option_text: 'False', is_correct: true },
        ]
      }
    ]
  }
];

export const mockLiveClasses: LiveClass[] = [
  {
    id: 1,
    course_id: 1,
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    instructor_id: 2,
    instructor_name: 'Dr. Sarah Jenkins',
    title: 'Live Workshop: Real-Time WebSockets & Database Optimization',
    description: 'Interactive session exploring Django Channels, Redis caching, and real-time dashboard notifications.',
    meeting_provider: 'zoom',
    meeting_url: 'https://zoom.us/j/1234567890',
    scheduled_start: '2026-11-15T16:00:00Z',
    scheduled_end: '2026-11-15T17:30:00Z',
    status: 'scheduled',
    participants_count: 85,
    is_registered: true,
  },
  {
    id: 2,
    course_id: 2,
    course_title: 'Applied Generative AI & LLM Systems Engineering',
    instructor_id: 5,
    instructor_name: 'Marcus Vance',
    title: 'Masterclass: Production Vector Search & Hybrid Reranking',
    description: 'Deep dive into BM25 + dense embedding hybrid search pipelines with Cohere and Qdrant.',
    meeting_provider: 'google_meet',
    meeting_url: 'https://meet.google.com/abc-defg-hij',
    scheduled_start: '2026-11-18T18:00:00Z',
    scheduled_end: '2026-11-18T19:30:00Z',
    status: 'scheduled',
    participants_count: 142,
    is_registered: false,
  }
];

export const mockCertificates: Certificate[] = [
  {
    id: 101,
    certificate_number: 'ZEN-2026-89410A',
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    student_name: 'Alex Morgan',
    issue_date: 'February 10, 2026',
    instructor_name: 'Dr. Sarah Jenkins',
    verification_url: 'https://zenler.io/verify/ZEN-2026-89410A',
    grade_percentage: 96.5,
  }
];

export const mockAssignments: Assignment[] = [
  {
    id: 1,
    course_id: 1,
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    title: 'Capstone: Build and Deploy a Multi-Tenant SaaS Backend',
    description: 'Implement organization isolation using custom middleware, JWT tokens, and automated test suites.',
    due_date: '2026-11-25T23:59:59Z',
    total_points: 100,
    submissions_count: 42,
    submission_status: 'submitted',
    grade: 95,
    feedback: 'Outstanding architecture! Clean separation of concerns and robust error handling.',
  }
];

export const mockPlatformStats: PlatformStats = {
  totalRevenue: 248690.00,
  monthlyRevenue: 34520.00,
  totalStudents: 14850,
  totalInstructors: 48,
  totalCourses: 124,
  activeEnrollments: 28940,
  completionRate: 78.4,
  pendingApprovals: 5,
};

export const mockOrders: Order[] = [
  {
    id: 1001,
    order_number: 'ORD-2026-9041',
    student_name: 'Alex Morgan',
    student_email: 'student@zenler.io',
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    amount: 49.99,
    status: 'succeeded',
    payment_method: 'Stripe (Credit Card)',
    created_at: '2026-01-18T14:28:10Z',
  },
  {
    id: 1002,
    order_number: 'ORD-2026-9042',
    student_name: 'Elena Rostova',
    student_email: 'elena.rostova@tech.io',
    course_title: 'Applied Generative AI & LLM Systems Engineering',
    amount: 59.99,
    status: 'succeeded',
    payment_method: 'PayPal',
    created_at: '2026-02-12T10:14:02Z',
  },
  {
    id: 1003,
    order_number: 'ORD-2026-9043',
    student_name: 'Liam Zhang',
    student_email: 'liam.z@corp.io',
    course_title: 'Modern Cloud Architecture with Docker, K8s & AWS',
    amount: 39.99,
    status: 'succeeded',
    payment_method: 'Stripe',
    created_at: '2026-02-13T16:45:00Z',
  }
];

export const mockCoupons: Coupon[] = [
  {
    id: 1,
    code: 'WELCOME50',
    discount_type: 'percentage',
    discount_value: 50,
    max_uses: 500,
    times_used: 184,
    valid_from: '2026-01-01T00:00:00Z',
    valid_until: '2026-12-31T23:59:59Z',
    is_active: true,
  },
  {
    id: 2,
    code: 'ZENLER2026',
    discount_type: 'percentage',
    discount_value: 20,
    max_uses: 1000,
    times_used: 412,
    valid_from: '2026-01-01T00:00:00Z',
    valid_until: '2026-12-31T23:59:59Z',
    is_active: true,
  }
];

export const mockCommunityPosts = [
  {
    id: 1,
    author_name: 'Dr. Sarah Jenkins',
    author_role: 'Lead Instructor',
    author_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    title: 'Tips for passing the Django 5 & SimpleJWT Capstone',
    content: 'Ensure your test suite covers refresh token rotation edge cases. If you encounter CORS issues during local Vite testing, verify CORS_ALLOWED_ORIGINS in settings.py!',
    category: 'Architecture & Security',
    tags: ['Django', 'JWT', 'Best Practices'],
    upvotes: 42,
    replies_count: 15,
    is_pinned: true,
    created_at: '2026-02-10T14:00:00Z'
  },
  {
    id: 2,
    author_name: 'Alex Morgan',
    author_role: 'Student',
    author_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    title: 'How are you organizing React 19 server/client state with DRF?',
    content: 'I created a dedicated Axios service layer with response interceptors. Anyone else using custom hooks for polling live webinar status?',
    category: 'Frontend Engineering',
    tags: ['React 19', 'Axios', 'State Management'],
    upvotes: 19,
    replies_count: 8,
    is_pinned: false,
    created_at: '2026-02-12T11:20:00Z'
  },
  {
    id: 3,
    author_name: 'Elena Rostova',
    author_role: 'Student',
    author_avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    title: 'Recommended vector database for production RAG pipelines?',
    content: 'We evaluated Pinecone vs Qdrant vs PGVector for 500k technical documents. PGVector with HNSW indexing performed remarkably well directly inside PostgreSQL!',
    category: 'Generative AI',
    tags: ['RAG', 'PostgreSQL', 'PGVector'],
    upvotes: 31,
    replies_count: 12,
    is_pinned: false,
    created_at: '2026-02-13T09:45:00Z'
  }
];

export const mockConversations = [
  {
    id: 1,
    contact_name: 'Dr. Sarah Jenkins',
    contact_role: 'Instructor',
    contact_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    last_message: 'Your capstone architectural submission has been graded. Great work on the permissions middleware!',
    unread_count: 1,
    online: true,
    updated_at: '10 mins ago'
  },
  {
    id: 2,
    contact_name: 'Marcus Vance',
    contact_role: 'Instructor',
    contact_avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    last_message: 'The recording for the Vector Search masterclass has been uploaded to Section 2.',
    unread_count: 0,
    online: false,
    updated_at: '2 hours ago'
  },
  {
    id: 3,
    contact_name: 'Zenler Student Support',
    contact_role: 'Support Staff',
    contact_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    last_message: 'Your certificate verification link has been renewed and is now active.',
    unread_count: 0,
    online: true,
    updated_at: 'Yesterday'
  }
];

export const mockChatMessages = [
  {
    id: 1,
    conversation_id: 1,
    sender_id: 2,
    sender_name: 'Dr. Sarah Jenkins',
    sender_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    content: 'Hi Alex, I reviewed your capstone submission on multi-tenant SaaS architecture.',
    timestamp: '10:15 AM',
    is_me: false
  },
  {
    id: 2,
    conversation_id: 1,
    sender_id: 1,
    sender_name: 'Alex Morgan',
    content: 'Thank you Dr. Sarah! Did the token rotation logic meet the security requirements?',
    timestamp: '10:18 AM',
    is_me: true
  },
  {
    id: 3,
    conversation_id: 1,
    sender_id: 2,
    sender_name: 'Dr. Sarah Jenkins',
    sender_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    content: 'Your capstone architectural submission has been graded. Great work on the permissions middleware! Scored 95/100.',
    timestamp: '10:22 AM',
    is_me: false
  }
];

export const mockSubscriptions = [
  {
    id: 1,
    plan_name: 'Zenler All-Access Pro Membership',
    price: 39.00,
    billing_period: 'monthly' as const,
    status: 'active' as const,
    renewal_date: 'March 18, 2026',
    card_last4: '4242',
    features: [
      'Unlimited access to all 120+ courses and bootcamps',
      'Free admission to all weekly live webinars and workshops',
      'Direct 1-on-1 instructor messaging and code reviews',
      'Verifiable industry-grade completion certificates',
      'Offline video downloads and code asset repository'
    ]
  }
];

export const mockStudentPayments = [
  {
    id: 1,
    invoice_number: 'INV-2026-0041',
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    amount: 49.99,
    payment_method: 'Visa ending in 4242',
    status: 'paid' as const,
    date: 'January 18, 2026',
    download_url: '#'
  },
  {
    id: 2,
    invoice_number: 'INV-2026-0089',
    course_title: 'Applied Generative AI & LLM Systems Engineering',
    amount: 59.99,
    payment_method: 'PayPal (alex@zenler.io)',
    status: 'paid' as const,
    date: 'February 1, 2026',
    download_url: '#'
  },
  {
    id: 3,
    invoice_number: 'INV-2026-0120',
    course_title: 'Monthly Pro Membership Renewal',
    amount: 39.00,
    payment_method: 'Visa ending in 4242',
    status: 'paid' as const,
    date: 'February 18, 2026',
    download_url: '#'
  }
];

export const mockWishlist = [
  {
    id: 1,
    course: mockCourses[2], // Modern Cloud Architecture with Docker, K8s & AWS
    saved_at: '2026-02-05T12:00:00Z'
  },
  {
    id: 2,
    course: mockCourses[3], // Enterprise UI/UX Design Systems & Figma Tokens
    saved_at: '2026-02-10T16:30:00Z'
  }
];

export const mockStaffReviews = [
  {
    id: 1,
    course_id: 1,
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    student_name: 'Alex Morgan',
    student_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    rating: 5,
    comment: 'The depth of explanation on Django JWT token rotation and PostgreSQL schemas is world-class. Best enterprise LMS course on the web!',
    created_at: '2026-02-08T10:14:00Z',
    response: 'Thank you Alex! Really glad the token rotation architecture proved valuable for your capstone project.'
  },
  {
    id: 2,
    course_id: 1,
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    student_name: 'Elena Rostova',
    student_avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    rating: 5,
    comment: 'Clear, concise, and production-tested. The interactive classroom player and downloadable assets made learning effortless.',
    created_at: '2026-02-10T15:30:00Z'
  },
  {
    id: 3,
    course_id: 2,
    course_title: 'Applied Generative AI & LLM Systems Engineering',
    student_name: 'Liam Zhang',
    rating: 4.8,
    comment: 'Great insights into PGVector and hybrid BM25 search. Would love even more examples of agentic swarms.',
    created_at: '2026-02-11T18:20:00Z'
  }
];

export const mockAttendanceRecords = [
  {
    id: 1,
    live_class_id: 1,
    live_class_title: 'Live Workshop: Real-Time WebSockets & Database Optimization',
    student_name: 'Alex Morgan',
    student_email: 'student@zenler.io',
    joined_at: '2026-11-15T16:01:10Z',
    left_at: '2026-11-15T17:30:00Z',
    duration_minutes: 89,
    status: 'present' as const
  },
  {
    id: 2,
    live_class_id: 1,
    live_class_title: 'Live Workshop: Real-Time WebSockets & Database Optimization',
    student_name: 'Elena Rostova',
    student_email: 'elena.rostova@tech.io',
    joined_at: '2026-11-15T16:15:20Z',
    left_at: '2026-11-15T17:28:00Z',
    duration_minutes: 73,
    status: 'late' as const
  },
  {
    id: 3,
    live_class_id: 1,
    live_class_title: 'Live Workshop: Real-Time WebSockets & Database Optimization',
    student_name: 'Carlos Mendez',
    student_email: 'carlos.m@dev.org',
    joined_at: '',
    duration_minutes: 0,
    status: 'absent' as const
  }
];

export const mockStaffStudents = [
  {
    id: 1,
    name: 'Alex Morgan',
    email: 'student@zenler.io',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    enrolled_courses: ['Full-Stack React & Django REST Enterprise Mastery', 'Applied Generative AI'],
    progress_average: 65,
    last_active: '2 hours ago',
    status: 'active' as const
  },
  {
    id: 2,
    name: 'Elena Rostova',
    email: 'elena.rostova@tech.io',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    enrolled_courses: ['Full-Stack React & Django REST Enterprise Mastery'],
    progress_average: 82,
    last_active: 'Yesterday',
    status: 'active' as const
  },
  {
    id: 3,
    name: 'Liam Zhang',
    email: 'liam.z@corp.io',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    enrolled_courses: ['Modern Cloud Architecture with Docker, K8s & AWS'],
    progress_average: 45,
    last_active: '3 days ago',
    status: 'active' as const
  },
  {
    id: 4,
    name: 'Sarah Connor',
    email: 'sarah.c@cyber.io',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    enrolled_courses: ['Enterprise UI/UX Design Systems & Figma Tokens'],
    progress_average: 100,
    last_active: 'Just now',
    status: 'active' as const
  }
];

export const mockStaffReports = {
  monthly_earnings: [
    { month: 'Sep', revenue: 9800, enrollments: 120 },
    { month: 'Oct', revenue: 14200, enrollments: 185 },
    { month: 'Nov', revenue: 18900, enrollments: 240 },
    { month: 'Dec', revenue: 22400, enrollments: 290 },
    { month: 'Jan', revenue: 29500, enrollments: 380 },
    { month: 'Feb', revenue: 34520, enrollments: 440 },
  ],
  top_courses: [
    { title: 'Full-Stack React & Django REST Enterprise Mastery', students: 2480, revenue: 123975.20, rating: 4.9 },
    { title: 'Applied Generative AI & LLM Systems Engineering', students: 3120, revenue: 187168.80, rating: 4.95 },
    { title: 'Modern Cloud Architecture with Docker, K8s & AWS', students: 1540, revenue: 61584.60, rating: 4.8 },
  ]
};

export const mockRolePermissions = [
  {
    id: 1,
    role_name: 'Super Administrator',
    description: 'Full unconstrained platform control, billing credentials, and system settings.',
    users_count: 2,
    permissions: ['all_permissions', 'manage_users', 'manage_financials', 'manage_security', 'view_telemetry']
  },
  {
    id: 2,
    role_name: 'Lead Instructor',
    description: 'Create & publish courses, schedule live webinars, evaluate capstones, and view course payouts.',
    users_count: 48,
    permissions: ['create_course', 'edit_curriculum', 'grade_assignments', 'host_live_class', 'reply_reviews']
  },
  {
    id: 3,
    role_name: 'Support & Academic Staff',
    description: 'Moderate community threads, assist learners with billing, and monitor session attendance.',
    users_count: 12,
    permissions: ['view_students', 'moderate_community', 'view_attendance', 'send_messages']
  },
  {
    id: 4,
    role_name: 'Student Learner',
    description: 'Standard enrolled student with classroom access, quiz taking, and discussion participation.',
    users_count: 14850,
    permissions: ['view_course', 'submit_assignments', 'take_quizzes', 'post_community']
  }
];

export const mockEmailCampaigns = [
  {
    id: 1,
    name: 'February 2026 Masterclass Announcement',
    subject: 'Join Dr. Sarah Jenkins this Thursday for Live WebSockets Workshop',
    audience: 'All Active Learners (14,800)',
    sent_count: 14800,
    open_rate: 44.2,
    status: 'sent' as const,
    sent_at: '2026-02-10T15:00:00Z'
  },
  {
    id: 2,
    name: 'Flash Sale: Generative AI Bootcamp 50% Off',
    subject: 'Limited-Time: Master Vector Databases & Agentic AI Systems',
    audience: 'Non-Enrolled Free Users (4,200)',
    sent_count: 4200,
    open_rate: 38.6,
    status: 'sent' as const,
    sent_at: '2026-02-05T12:00:00Z'
  },
  {
    id: 3,
    name: 'Spring 2026 Curriculum Roadmap Preview',
    subject: 'Sneak Peek: Rust, Go Microservices, and Kubernetes Deployments',
    audience: 'Subscribers & Members (2,800)',
    sent_count: 0,
    open_rate: 0,
    status: 'scheduled' as const,
    sent_at: '2026-02-25T10:00:00Z'
  }
];

export const mockSystemNotifications = [
  {
    id: 1,
    title: 'Platform Maintenance Notice: Sunday 02:00 UTC',
    message: 'PostgreSQL read replicas undergoing minor performance upgrades. Zero downtime expected.',
    target_group: 'All Users',
    type: 'info' as const,
    created_at: '2026-02-12T08:00:00Z'
  },
  {
    id: 2,
    title: 'New Enterprise Course Published',
    message: 'Applied Generative AI & LLM Systems Engineering is now available in the public catalog.',
    target_group: 'Students',
    type: 'success' as const,
    created_at: '2026-02-10T14:30:00Z'
  },
  {
    id: 3,
    title: 'Security Alert: Failed Token Refresh Spike',
    message: 'Rate limiting successfully blocked 32 anomalous auth attempts from IP 192.168.1.100.',
    target_group: 'Administrators',
    type: 'warning' as const,
    created_at: '2026-02-11T22:15:00Z'
  }
];

export const mockCMSPages = [
  {
    id: 1,
    title: 'About Zenler Enterprise Academy',
    slug: 'about-us',
    is_published: true,
    last_updated: '2026-01-20',
    views: 12450
  },
  {
    id: 2,
    title: 'Student Code of Conduct & Honor Pledge',
    slug: 'honor-code',
    is_published: true,
    last_updated: '2026-01-15',
    views: 8920
  },
  {
    id: 3,
    title: 'Terms of Service & 30-Day Guarantee',
    slug: 'terms-and-refunds',
    is_published: true,
    last_updated: '2026-02-01',
    views: 15400
  },
  {
    id: 4,
    title: 'Instructor Partnership Program Guidelines',
    slug: 'teach-with-us',
    is_published: true,
    last_updated: '2026-02-05',
    views: 6100
  }
];

export const mockAuditLogs = [
  {
    id: 1,
    user_email: 'admin@zenler.io',
    action: 'Changed global currency settings to USD',
    module: 'System Settings',
    ip_address: '198.51.100.24',
    timestamp: '2026-02-12 08:14:22'
  },
  {
    id: 2,
    user_email: 'admin@zenler.io',
    action: 'Approved course: Full-Stack React & Django',
    module: 'Course Approvals',
    ip_address: '198.51.100.24',
    timestamp: '2026-02-12 07:30:10'
  },
  {
    id: 3,
    user_email: 'dr_sarah@zenler.io',
    action: 'Graded capstone assignment for alex_student (Score: 95)',
    module: 'Assignment Gradebook',
    ip_address: '203.0.113.88',
    timestamp: '2026-02-11 19:42:05'
  },
  {
    id: 4,
    user_email: 'system_cron',
    action: 'Generated monthly billing statements and Stripe invoices',
    module: 'Financials Engine',
    ip_address: '127.0.0.1',
    timestamp: '2026-02-11 00:00:01'
  },
  {
    id: 5,
    user_email: 'admin@zenler.io',
    action: 'Issued promo coupon WELCOME50 (50% discount)',
    module: 'Coupons Engine',
    ip_address: '198.51.100.24',
    timestamp: '2026-02-10 11:20:44'
  }
];

export const mockMembershipTiers = [
  {
    id: 1,
    name: 'Starter Monthly Pass',
    price: 29.00,
    interval: 'monthly' as const,
    active_members: 1420,
    features: ['Access to all foundational web development courses', 'Community discussion participation', 'Certificate of completion on passing']
  },
  {
    id: 2,
    name: 'All-Access Pro Academy',
    price: 49.00,
    interval: 'monthly' as const,
    active_members: 4890,
    is_popular: true,
    features: ['Unlimited access to all 120+ courses & bootcamps', 'Free admission to all weekly live webinars', 'Direct 1-on-1 code reviews with instructors', 'Verifiable digital credentials & PDF diplomas']
  },
  {
    id: 3,
    name: 'Annual Enterprise Pass',
    price: 399.00,
    interval: 'yearly' as const,
    active_members: 1840,
    features: ['All All-Access Pro features included', '2 months free savings', 'Priority 1-hour instructor response time', 'Private Slack/Discord architecture channel']
  }
];



