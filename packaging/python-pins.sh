# packaging/python-pins.sh: the python-build-standalone pins, sourced by build-sidecar.sh (the Linux Python)
# and build-sidecar-windows.sh (the Windows Python, and the Linux one it runs pip with). Both packages ship
# the same Python version. Bump all of them together, and check each sha256 by hand against the release's
# SHA256SUMS.
# shellcheck shell=bash

PBS_TAG=20261009
PBS_PY=3.12.15
PBS_URL="https://github.com/astral-sh/python-build-standalone/releases/download/${PBS_TAG}"
PBS_FILE_LINUX="cpython-${PBS_PY}+${PBS_TAG}-x86_64-unknown-linux-gnu-install_only_stripped.tar.gz"
PBS_SHA256_LINUX=ffa8f85f1b56e88b687f08d743d817015524b86a9365fd921243132b80f1a36d
PBS_FILE_WINDOWS="cpython-${PBS_PY}+${PBS_TAG}-x86_64-pc-windows-msvc-install_only_stripped.tar.gz"
PBS_SHA256_WINDOWS=11ed9f8a6ac64fb1b5a55e40e305a6744a3f77a70863c8f8197a6e4349abc64a
