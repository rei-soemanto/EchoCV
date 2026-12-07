import argparse
import json
import time
import urllib.robotparser
from datetime import date
from pathlib import Path
from urllib.parse import urljoin

from scrapling.fetchers import Fetcher

from job_scraper.skills import extract_skills, top_skills

BASE = "https://www.kalibrr.com"
LISTING = BASE + "/id-ID/job-board/te/{query}/1"
USER_AGENT = "EchoCV-research/0.1 (+https://github.com/rei-soemanto/EchoCV)"
DEFAULT_QUERIES = [
    "software-engineer",
    "backend-developer",
    "frontend-developer",
    "fullstack-developer",
    "mobile-developer",
    "qa-engineer",
    "data-analyst",
    "data-scientist",
    "ui-ux-designer",
    "devops-engineer",
    "cyber-security",
    "product-manager",
    "business-analyst",
    "system-analyst",
    "network-engineer",
]
INDUSTRY_QUERIES = [
    "accountant",
    "finance",
    "digital-marketing",
    "sales",
    "human-resources",
    "customer-service",
    "teacher",
    "nurse",
    "hotel",
    "manufacturing",
    "operations",
    "admin",
]
OUTPUT = Path(__file__).resolve().parents[3] / "shared" / "questions" / "role-skills.json"


def allowed_by_robots(url: str) -> bool:
    parser = urllib.robotparser.RobotFileParser()
    parser.set_url(BASE + "/robots.txt")
    parser.read()
    return parser.can_fetch(USER_AGENT, url)


def get(url: str):
    return Fetcher.get(url, headers={"User-Agent": USER_AGENT}, timeout=25)


def job_links(query: str, limit: int) -> list[str]:
    page = get(LISTING.format(query=query))
    links = [a.attrib.get("href", "") for a in page.css("a[href*='/jobs/']")]
    unique = [link for link in dict.fromkeys(links) if "/c/" in link]
    return [urljoin(BASE, link) for link in unique[:limit]]


def scrape_query(query: str, postings: int, delay: float, industry: bool = False) -> dict:
    per_posting = []
    for url in job_links(query, postings):
        if not allowed_by_robots(url):
            continue
        time.sleep(delay)
        page = get(url)
        main = page.css("main")
        text = main[0].get_all_text() if main else ""
        per_posting.append(extract_skills(text, industry))
    return {"postings": len(per_posting), "skills": top_skills(per_posting)}


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument("--queries", nargs="*", default=DEFAULT_QUERIES)
    args.add_argument("--postings", type=int, default=8)
    args.add_argument("--delay", type=float, default=2.0)
    args.add_argument("--output", type=Path, default=OUTPUT)
    args.add_argument("--industries", action="store_true", help="scrape the non-IT industry queries too")
    options = args.parse_args()
    if options.industries:
        options.queries = [*options.queries, *INDUSTRY_QUERIES]

    previous = json.loads(options.output.read_text())["roles"] if options.output.exists() else {}
    roles = dict(previous)
    queries = [(query, query in INDUSTRY_QUERIES) for query in options.queries]
    for query, industry in queries:
        time.sleep(options.delay)
        roles[query.replace("-", " ")] = scrape_query(query, options.postings, options.delay, industry)
    options.output.write_text(
        json.dumps(
            {
                "source": "kalibrr.com public job postings",
                "scraped_on": date.today().isoformat(),
                "roles": roles,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n"
    )


if __name__ == "__main__":
    main()
