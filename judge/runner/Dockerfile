# Runner image: the sandbox that user code executes in. Built once, started fresh for every job.
# The judge launches it with --network none --read-only --cap-drop ALL, a memory/pids/cpu limit and a non-root user.
FROM node:22-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 \
 && rm -rf /var/lib/apt/lists/* /usr/share/doc /usr/share/man

COPY runner.mjs sql_runner.py /opt/runner/
RUN chmod 0444 /opt/runner/runner.mjs /opt/runner/sql_runner.py

# Defence in depth: the judge also passes --user 65534:65534 at run time.
USER 65534:65534
WORKDIR /tmp
ENTRYPOINT ["node", "/opt/runner/runner.mjs"]
