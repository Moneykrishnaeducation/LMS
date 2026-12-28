"""
Django settings for LMS Backend project.
Production-grade LMS Platform supporting:
1. Client Panel (Students / Learners)
2. Staff Panel (Instructors / Managers / Support Staff)
3. Admin Panel (Super Admin / Administrators)
"""

import os
import sys
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv
from django.core.exceptions import ImproperlyConfigured

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from .env file
env_path = BASE_DIR / '.env'
if not env_path.exists():
    env_path = BASE_DIR.parent / '.env'
if env_path.exists():
    load_dotenv(env_path)

# Ensure apps directory is on python path
sys.path.insert(0, str(BASE_DIR))
sys.path.insert(0, str(BASE_DIR / 'apps'))

# Quick-start development settings - unsuitable for production
DEBUG = os.getenv('DEBUG', 'False').lower() in ('true', '1', 'yes')

SECRET_KEY = os.getenv('SECRET_KEY', '').strip()
if not SECRET_KEY or SECRET_KEY.lower() in {'change-this-to-a-secure-secret-key-in-production', 'change-me'}:
    if not DEBUG:
        raise ImproperlyConfigured('Set a non-placeholder SECRET_KEY when DEBUG is disabled.')
    if not SECRET_KEY:
        SECRET_KEY = 'django-insecure-local-development-only-change-me'

ALLOWED_HOSTS = [h.strip() for h in os.getenv('ALLOWED_HOSTS', 'localhost,127.0.0.1,[::1]').split(',') if h.strip()]
if DEBUG and 'testserver' not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append('testserver')

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# Application definition
INSTALLED_APPS = [
    # Django Built-in Apps
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework_simplejwt.token_blacklist',

    # Third Party Packages
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',

    # Eight consolidated LMS apps
    'apps.accounts',
    'apps.authentication',
    'apps.roles_permissions',
    'apps.organizations',
    'apps.admin',
    'apps.admin_operations',
    'apps.staff',
    'apps.students',

]

# The eight consolidated LMS domain apps are intentionally syncdb-managed
# while the migration history from the legacy split is reconciled. Keep Django's
# built-in auth/contenttypes migrations enabled so auth_group exists before
# syncdb creates the custom User model's M2M tables. admin_operations retains
# its committed migrations and is not part of this override.
MIGRATION_MODULES = {
    'accounts': None,
    'authentication': None,
    'roles_permissions': None,
    'organizations': None,
    'lms_admin': None,
    'staff': None,
    'students': None,
}

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'config.middleware.MediaFrameMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# Allow framing for LMS document previews, video players, and embeds
X_FRAME_OPTIONS = 'SAMEORIGIN'

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

# Database Configuration with PostgreSQL and .env fallback
DB_NAME = os.getenv('DB_NAME', 'lms_db')
DB_USER = os.getenv('DB_USER', 'lms_user')
DB_PASSWORD = os.getenv('DB_PASSWORD', '')
if not DEBUG and (not DB_PASSWORD or DB_PASSWORD.strip().lower() in {'lms_password', 'password', 'change-me', 'replace-with-a-strong-database-password'}):
    raise ImproperlyConfigured('Set a non-placeholder DB_PASSWORD in the environment when DEBUG is disabled.')
DB_HOST = os.getenv('DB_HOST', '127.0.0.1')
DB_PORT = os.getenv('DB_PORT', '5432')
# Default to SSL for remote PostgreSQL hosts while allowing non-SSL localhost dev.
DB_SSLMODE = os.getenv('DB_SSLMODE') or (
    'prefer' if DB_HOST in ('127.0.0.1', 'localhost', '::1') else 'require'
)

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': DB_NAME,
        'USER': DB_USER,
        'PASSWORD': DB_PASSWORD,
        'HOST': DB_HOST,
        'PORT': DB_PORT,
        'OPTIONS': {
            'sslmode': DB_SSLMODE,
        },
    }
}

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 8},
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
    {
        'NAME': 'apps.authentication.validators.StrongPasswordValidator',
    },
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [BASE_DIR / 'static']

# Media files
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# REST Framework Settings
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'apps.authentication.cookie_auth.CookieJWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ),
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': os.getenv('API_ANON_RATE', '100/hour'),
        'user': os.getenv('API_USER_RATE', '1000/hour'),
        'login': os.getenv('API_LOGIN_RATE', '10/minute'),
        'password_reset': os.getenv('API_PASSWORD_RESET_RATE', '5/hour'),
        'otp_verify': os.getenv('API_OTP_VERIFY_RATE', '10/minute'),
    },
}

# JWT Authentication Settings
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(
        minutes=int(os.getenv('JWT_ACCESS_TOKEN_LIFETIME_MINUTES', 60))
    ),
    'REFRESH_TOKEN_LIFETIME': timedelta(
        days=int(os.getenv('JWT_REFRESH_TOKEN_LIFETIME_DAYS', 7))
    ),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
}

# CORS Configuration
CORS_ALLOW_ALL_ORIGINS = DEBUG
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv('CORS_ALLOWED_ORIGINS', 'http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173').split(',')
    if origin.strip()
]
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]

# Zoom Meeting API (Server-to-Server OAuth & Webhooks)
ZOOM_ACCOUNT_ID = os.getenv('ZOOM_ACCOUNT_ID', '')
ZOOM_CLIENT_ID = os.getenv('ZOOM_CLIENT_ID', '')
ZOOM_CLIENT_SECRET = os.getenv('ZOOM_CLIENT_SECRET', '')
ZOOM_HOST_USER_ID = os.getenv('ZOOM_HOST_USER_ID', 'me')
ZOOM_WEBHOOK_SECRET_TOKEN = os.getenv('ZOOM_WEBHOOK_SECRET_TOKEN', '')
ZOOM_API_BASE_URL = os.getenv('ZOOM_API_BASE_URL', 'https://api.zoom.us/v2')
ZOOM_OAUTH_TOKEN_URL = os.getenv('ZOOM_OAUTH_TOKEN_URL', 'https://zoom.us/oauth/token')
ZOOM_DEFAULT_TIMEZONE = os.getenv('ZOOM_DEFAULT_TIMEZONE', 'Asia/Kolkata')
ZOOM_JOIN_WINDOW_MINUTES_BEFORE = int(os.getenv('ZOOM_JOIN_WINDOW_MINUTES_BEFORE', '15'))

# Email / SMTP Configuration
EMAIL_HOST = os.getenv('EMAIL_HOST', '')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', '587'))
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() in ('true', '1', 'yes')
EMAIL_USE_SSL = os.getenv('EMAIL_USE_SSL', 'False').lower() in ('true', '1', 'yes')
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
EMAIL_TIMEOUT = int(os.getenv('EMAIL_TIMEOUT', '10'))
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', EMAIL_HOST_USER or 'noreply@lmsplatform.com')
FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:5173')
EMAIL_BACKEND = os.getenv(
    'EMAIL_BACKEND',
    'django.core.mail.backends.smtp.EmailBackend'
    if EMAIL_HOST
    else ('django.core.mail.backends.console.EmailBackend' if DEBUG else 'django.core.mail.backends.smtp.EmailBackend'),
)


# Production transport and browser security. Configure the reverse proxy to overwrite
# X-Forwarded-Proto before enabling SECURE_PROXY_SSL_HEADER.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = os.getenv('SECURE_SSL_REDIRECT', 'False' if DEBUG else 'True').lower() in ('true', '1', 'yes')
SESSION_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_HTTPONLY = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '0' if DEBUG else '31536000'))
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.getenv('SECURE_HSTS_INCLUDE_SUBDOMAINS', 'True').lower() in ('true', '1', 'yes')
SECURE_HSTS_PRELOAD = os.getenv('SECURE_HSTS_PRELOAD', 'False').lower() in ('true', '1', 'yes')
CSRF_TRUSTED_ORIGINS = [
    origin.strip() for origin in os.getenv('CSRF_TRUSTED_ORIGINS', '').split(',') if origin.strip()
]

# HttpOnly JWT cookies. Production defaults to Secure; override only for local HTTP development.
AUTH_COOKIE_ACCESS_NAME = os.getenv('AUTH_COOKIE_ACCESS_NAME', 'lms_access')
AUTH_COOKIE_REFRESH_NAME = os.getenv('AUTH_COOKIE_REFRESH_NAME', 'lms_refresh')
AUTH_COOKIE_SECURE = os.getenv('AUTH_COOKIE_SECURE', 'False' if DEBUG else 'True').lower() in ('true', '1', 'yes')
AUTH_COOKIE_SAMESITE = os.getenv('AUTH_COOKIE_SAMESITE', 'Lax')
AUTH_COOKIE_DOMAIN = os.getenv('AUTH_COOKIE_DOMAIN') or None
AUTH_COOKIE_PATH = '/'
CSRF_COOKIE_SAMESITE = AUTH_COOKIE_SAMESITE
CSRF_COOKIE_DOMAIN = AUTH_COOKIE_DOMAIN
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SECURE = AUTH_COOKIE_SECURE
