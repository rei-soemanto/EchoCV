from collections import Counter

from job_scraper.skills import extract_skills, top_skills


def test_finds_known_terms_case_insensitive():
    found = extract_skills("We need Python, React Native and CI/CD with Docker.")
    assert {"python", "react native", "ci/cd", "docker"} <= set(found)


def test_does_not_match_inside_other_words():
    assert "java" not in extract_skills("We love javascript only")
    assert "go" not in extract_skills("Let us go")
    assert "c++" in extract_skills("Strong C++ skills")


def test_top_skills_ranks_by_share_and_drops_rare():
    postings = [
        Counter({"python": 1, "sql": 1}),
        Counter({"python": 1}),
        Counter({"python": 1, "docker": 1}),
        Counter({"python": 1}),
    ]
    ranked = top_skills(postings, minimum_share=0.3)
    assert ranked[0] == {"skill": "python", "share": 1.0}
    assert all(item["skill"] != "sql" for item in ranked)


def test_top_skills_empty():
    assert top_skills([]) == []


def test_industry_mode_finds_non_it_terms_and_ignores_it_terms():
    found = extract_skills("Accounting and tax reporting with Excel, plus Java.", industry=True)
    assert {"accounting", "tax", "excel"} <= set(found)
    assert "java" not in found
