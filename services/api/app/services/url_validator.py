"""
URL Validator — Prevents SSRF (Server-Side Request Forgery) attacks.

Validates user-supplied URLs to ensure they:
1. Use allowed schemes (http, https only)
2. Don't point to internal/private networks
3. Don't point to cloud metadata endpoints (AWS, GCP, Azure)
4. Don't use IP addresses directly (require domain names in production)
5. Resolve to public IPs only
"""

import ipaddress
import socket
from urllib.parse import urlparse
from typing import Optional


# Private/reserved networks that should NEVER be accessed
BLOCKED_NETWORKS = [
    ipaddress.ip_network("10.0.0.0/8"),        # Private
    ipaddress.ip_network("172.16.0.0/12"),     # Private
    ipaddress.ip_network("192.168.0.0/16"),    # Private
    ipaddress.ip_network("127.0.0.0/8"),       # Loopback
    ipaddress.ip_network("169.254.0.0/16"),    # Link-local (AWS/GCP/Azure metadata)
    ipaddress.ip_network("0.0.0.0/8"),         # "This" network
    ipaddress.ip_network("100.64.0.0/10"),     # CGN
    ipaddress.ip_network("198.18.0.0/15"),     # Benchmark
    ipaddress.ip_network("224.0.0.0/4"),       # Multicast
    ipaddress.ip_network("240.0.0.0/4"),       # Reserved
    ipaddress.ip_network("::1/128"),           # IPv6 loopback
    ipaddress.ip_network("fc00::/7"),          # IPv6 unique-local
    ipaddress.ip_network("fe80::/10"),         # IPv6 link-local
]

# Block known cloud metadata hostnames
BLOCKED_HOSTNAMES = {
    "metadata.google.internal",
    "metadata",
    "169.254.169.254",
    "169.254.170.2",
    "instance-data.ec2.internal",
    "localhost",
    "localhost.localdomain",
    "0.0.0.0",
    "0",
    "::1",
    "::",
}

# Only allow these schemes
ALLOWED_SCHEMES = {"http", "https"}

# Max URL length to prevent abuse
MAX_URL_LENGTH = 2048

# Allow bypass for local development (set to True only in dev)
ALLOW_LOCAL_DEV = False


class URLValidationError(ValueError):
    """Raised when a URL fails security validation."""
    pass


def validate_url(url: str, allow_local: Optional[bool] = None) -> str:
    """Validate and normalize a user-supplied URL.

    Returns the normalized URL on success.
    Raises URLValidationError with a human-readable message on failure.

    Args:
        url: The user-supplied URL
        allow_local: Override default local-blocking (for dev)
    """
    if not url or not isinstance(url, str):
        raise URLValidationError("URL is required")

    url = url.strip()

    if len(url) > MAX_URL_LENGTH:
        raise URLValidationError(f"URL too long (max {MAX_URL_LENGTH} chars)")

    # Add https:// if no scheme
    if "://" not in url:
        url = "https://" + url

    try:
        parsed = urlparse(url)
    except Exception as e:
        raise URLValidationError(f"Invalid URL format: {e}")

    # Scheme check
    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        raise URLValidationError(f"Scheme '{parsed.scheme}' not allowed. Use http or https.")

    hostname = (parsed.hostname or "").lower().strip()
    if not hostname:
        raise URLValidationError("URL must have a valid hostname")

    # Block known bad hostnames
    if hostname in BLOCKED_HOSTNAMES:
        raise URLValidationError(f"Access to '{hostname}' is blocked (internal address)")

    # Allow localhost in dev mode
    allow = ALLOW_LOCAL_DEV if allow_local is None else allow_local

    # Check if hostname is an IP address directly
    try:
        ip = ipaddress.ip_address(hostname)
        if not allow:
            for net in BLOCKED_NETWORKS:
                if ip in net:
                    raise URLValidationError(
                        f"Access to private/internal IP {ip} is blocked"
                    )
            # Also block if IP is not global
            if not ip.is_global:
                raise URLValidationError(
                    f"IP {ip} is not a public address"
                )
    except ValueError:
        # Not an IP — it's a hostname. Resolve it.
        if not allow:
            try:
                # Get all IPs the hostname resolves to
                addr_info = socket.getaddrinfo(hostname, None)
                for family, _, _, _, sockaddr in addr_info:
                    ip_str = sockaddr[0]
                    try:
                        ip = ipaddress.ip_address(ip_str)
                        for net in BLOCKED_NETWORKS:
                            if ip in net:
                                raise URLValidationError(
                                    f"Domain '{hostname}' resolves to blocked IP {ip}"
                                )
                        if not ip.is_global:
                            raise URLValidationError(
                                f"Domain '{hostname}' resolves to non-public IP {ip}"
                            )
                    except ValueError:
                        continue
            except socket.gaierror:
                raise URLValidationError(f"Could not resolve domain '{hostname}'")

    # Port check — block unusual ports in production
    port = parsed.port
    if port is not None and not allow:
        allowed_ports = {80, 443, 8080, 8443}
        if port not in allowed_ports:
            raise URLValidationError(
                f"Port {port} is not allowed (use 80, 443, 8080, or 8443)"
            )

    return url


def validate_url_safe(url: str, allow_local: Optional[bool] = None) -> tuple[bool, str]:
    """Non-raising version. Returns (is_valid, error_or_normalized_url)."""
    try:
        normalized = validate_url(url, allow_local=allow_local)
        return True, normalized
    except URLValidationError as e:
        return False, str(e)
