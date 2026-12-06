# Job scraper

Collects which skills real job postings ask for, so EchoCV can write interview questions for roles outside the built-in list.

- Source: public job postings on kalibrr.com, fetched with Scrapling. It checks the site's robots.txt before every posting, sends a named user agent and waits between requests.
- It stores only skill names and how common they are, never posting text, company names or links.
- LinkedIn is not used: its terms forbid automated access. CekKerja is not used: its HTTPS certificate is invalid.

```bash
cd tools/job-scraper
uv sync
uv run python -m job_scraper.scrape
uv run pytest
```

The result is written to `shared/questions/role-skills.json`. Run it again to refresh it.
