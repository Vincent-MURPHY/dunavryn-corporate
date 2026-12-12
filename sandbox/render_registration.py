"""Render the registration entry point with the validated website deployment destinations."""
import argparse
import os
from pathlib import Path

from serve import SiteConfig


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("template", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    config = SiteConfig.load(os.environ)
    args.output.write_text(config.render_html(args.template.read_text(encoding="utf-8")), encoding="utf-8")


if __name__ == "__main__":
    main()
