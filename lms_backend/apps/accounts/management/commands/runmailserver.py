import asyncio
from django.core.management.base import BaseCommand

from mail_server import serve_mail_server


class Command(BaseCommand):
    help = 'Runs the local LMS SMTP mail server and Web Inbox viewer in this terminal.'

    def add_arguments(self, parser):
        parser.add_argument('--host', default='127.0.0.1', help='SMTP host (default: 127.0.0.1)')
        parser.add_argument('--port', type=int, default=1025, help='SMTP port (default: 1025)')
        parser.add_argument('--web-host', default='127.0.0.1', help='Web Inbox host (default: 127.0.0.1)')
        parser.add_argument('--web-port', type=int, default=8025, help='Web Inbox port (default: 8025)')
        parser.add_argument('--no-web', action='store_true', help='Disable the Web Inbox HTTP viewer')

    def handle(self, *args, **options):
        try:
            asyncio.run(
                serve_mail_server(
                    smtp_host=options['host'],
                    smtp_port=options['port'],
                    web_host=options['web_host'],
                    web_port=options['web_port'],
                    enable_web=not options['no_web'],
                )
            )
        except KeyboardInterrupt:
            self.stdout.write('Mail server stopped.')
