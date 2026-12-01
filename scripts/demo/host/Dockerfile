# SPDX-License-Identifier: GPL-3.0-only
# Throwaway SSH + tmux host for recording the demo GIF.
# Key-only login for user "demo"; the public key is mounted at run time.
FROM debian:trixie-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-server tmux htop procps locales \
 && rm -rf /var/lib/apt/lists/* \
 && sed -i 's/^# *en_US.UTF-8/en_US.UTF-8/' /etc/locale.gen && locale-gen \
 && mkdir -p /run/sshd \
 && useradd -m -s /bin/bash demo \
 && passwd -d demo

ENV LANG=en_US.UTF-8
COPY sshd_config /etc/ssh/sshd_config.d/demo.conf
COPY bashrc /home/demo/.bashrc
COPY tmux.conf /home/demo/.tmux.conf
COPY app/build.sh /home/demo/app/build.sh
COPY entrypoint.sh /usr/local/bin/demo-entrypoint
RUN chown -R demo:demo /home/demo/.bashrc /home/demo/.tmux.conf /home/demo/app

EXPOSE 22
CMD ["/usr/local/bin/demo-entrypoint"]
