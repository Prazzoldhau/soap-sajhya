"""
Entry point cPanel's "Setup Python App" (Phusion Passenger) looks for by this exact
filename at the application root. It must expose a WSGI callable named `application`.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

from django.core.wsgi import get_wsgi_application  # noqa: E402

application = get_wsgi_application()
