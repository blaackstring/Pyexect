# ───────────────────────────────────────────────────────────
#  python-sandbox — minimal, hardened Python 3.12 image
#  Runs as non-root UID 1000 with no shell access
# ───────────────────────────────────────────────────────────
FROM python:3.12-slim

# Create a non-root user with UID 1000
RUN groupadd -g 1000 sandbox_user && \
    useradd -u 1000 -g sandbox_user -d /sandbox -s /usr/sbin/nologin sandbox_user

WORKDIR /sandbox

# Install only the required libraries
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt && \
    rm /tmp/requirements.txt && \
    # Remove pip and setuptools to reduce attack surface
    pip uninstall -y pip setuptools wheel 2>/dev/null || true && \
    # Clean up unnecessary files
    find /usr -name "*.pyc" -delete && \
    find /usr -name "__pycache__" -delete

# Set correct permissions
RUN chown -R sandbox_user:sandbox_user /sandbox

# Drop to non-root user
USER sandbox_user

# No CMD or ENTRYPOINT — container is exec'd into by the backend
CMD ["python3"]
