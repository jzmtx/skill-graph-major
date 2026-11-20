from groq_models import GROQ_PRIMARY, GROQ_FAST
import os
import json
import requests
from groq import Groq
from database import supabase
from dotenv import dotenv_values
import random

env_vars = dotenv_values(".env")
keys_str = env_vars.get("GROQ_API_KEYS", env_vars.get("GROQ_API_KEY", ""))
key_list = [k.strip() for k in keys_str.split(",") if k.strip()]
groq_client = Groq(api_key=random.choice(key_list) if key_list else None)

# ---------------------------------------------------------
# 1. External Knowledge Fetchers (PyPI, NPM, GitHub)
# ---------------------------------------------------------
def fetch_pypi_metadata(package_name: str) -> dict:
    """Fetch package metadata and dependencies from PyPI."""
    try:
        url = f"https://pypi.org/pypi/{requests.utils.quote(package_name)}/json"
        res = requests.get(url, timeout=4)
        if res.status_code == 200:
            data = res.json()
            info = data.get("info", {})
            project_urls = info.get("project_urls") or {}
            docs_url = (
                project_urls.get("Documentation") or 
                project_urls.get("Homepage") or 
                project_urls.get("Source") or 
                info.get("home_page") or 
                f"https://pypi.org/project/{package_name}/"
            )
            return {
                "exists": True,
                "source": "pypi",
                "description": info.get("summary", ""),
                "requires_dist": info.get("requires_dist", []) or [],
                "docs_url": docs_url,
                "version": info.get("version", "")
            }
    except Exception as e:
        print(f"PyPI Fetch Error for {package_name}: {e}")
    return {"exists": False}

def fetch_npm_metadata(package_name: str) -> dict:
    """Fetch package metadata and dependencies from NPM."""
    try:
        url = f"https://registry.npmjs.org/{requests.utils.quote(package_name)}/latest"
        res = requests.get(url, timeout=4)
        if res.status_code == 200:
            data = res.json()
            docs_url = data.get("homepage") or f"https://www.npmjs.com/package/{package_name}"
            return {
                "exists": True,
                "source": "npm",
                "description": data.get("description", ""),
                "dependencies": list((data.get("dependencies") or {}).keys()),
                "peerDependencies": list((data.get("peerDependencies") or {}).keys()),
                "docs_url": docs_url,
                "version": data.get("version", "")
            }
    except Exception as e:
        print(f"NPM Fetch Error for {package_name}: {e}")
    return {"exists": False}

def fetch_github_metadata(tech_name: str) -> dict:
    """Fetch open-source repo presence, stars, and documentation link from GitHub."""
    try:
        clean_name = tech_name.strip().replace(" ", "+")
        url = f"https://api.github.com/search/repositories?q={clean_name}&sort=stars&order=desc"
        headers = {"User-Agent": "SkillGraph-KnowledgeFusion/2.0", "Accept": "application/vnd.github.v3+json"}
        res = requests.get(url, headers=headers, timeout=4)
        if res.status_code == 200:
            data = res.json()
            items = data.get("items", [])
            if items:
                top = items[0]
                stars = top.get("stargazers_count", 0)
                homepage = top.get("homepage")
                docs_url = homepage if (homepage and homepage.startswith("http")) else top.get("html_url")
                return {
                    "exists": True,
                    "source": "github",
                    "repo_name": top.get("full_name"),
                    "description": top.get("description", ""),
                    "stars": stars,
                    "docs_url": docs_url,
                    "topics": top.get("topics", [])
                }
    except Exception as e:
        print(f"GitHub Fetch Error for {tech_name}: {e}")
    return {"exists": False}

def verify_technology_presence(tech_name: str) -> dict:
    """
    Multi-registry prober: verifies whether an emerging technology genuinely exists,
    identifying official manifests, documentation URLs, and computing a confidence score.
    """
    clean_name = tech_name.strip()
    pkg_name = clean_name.lower().replace(" ", "-")
    pypi_data = fetch_pypi_metadata(pkg_name)
    npm_data = fetch_npm_metadata(pkg_name)
    gh_data = fetch_github_metadata(clean_name)

    is_pypi = pypi_data.get("exists", False)
    is_npm = npm_data.get("exists", False)
    is_gh = gh_data.get("exists", False) and gh_data.get("stars", 0) >= 50

    is_verified = is_pypi or is_npm or is_gh
    
    if is_pypi:
        primary_source = "pypi"
        confidence_score = 95.0
        docs_url = pypi_data.get("docs_url")
        desc = pypi_data.get("description")
    elif is_npm:
        primary_source = "npm"
        confidence_score = 95.0
        docs_url = npm_data.get("docs_url")
        desc = npm_data.get("description")
    elif is_gh:
        primary_source = "github"
        confidence_score = 90.0
        docs_url = gh_data.get("docs_url")
        desc = gh_data.get("description")
    else:
        primary_source = "llm_inferred"
        confidence_score = 60.0
        docs_url = f"https://www.google.com/search?q={tech_name.replace(' ', '+')}+official+documentation"
        desc = f"Technical skill or framework for {tech_name}"

    return {
        "tech_name": tech_name,
        "is_verified": is_verified,
        "confidence_score": confidence_score,
        "primary_source": primary_source,
        "official_docs_url": docs_url,
        "description": desc,
        "pypi_data": pypi_data if is_pypi else {},
        "npm_data": npm_data if is_npm else {},
        "github_data": gh_data if is_gh else {}
    }

# ---------------------------------------------------------
# 2. LLM Validation Layer (Knowledge Fusion with Grounded Context)
# ---------------------------------------------------------
def classify_and_extract_relationships(tech_name: str, pypi_data: dict, npm_data: dict, github_data: dict = None) -> dict:
    """Use LLaMA-3 to fuse real API context and extract verified conceptual prerequisites."""
    github_data = github_data or {}
    model_name = GROQ_FAST
    
    prompt = f"""
    You are a Knowledge Graph extraction agent.
    Analyze the technology: "{tech_name}"
    
    Verified External API Context:
    PyPI Package Data: {json.dumps(pypi_data)}
    NPM Package Data: {json.dumps(npm_data)}
    GitHub Repository Data: {json.dumps(github_data)}
    
    Determine the most accurate category for this technology and its high-level prerequisites/dependencies.
    Only include HIGH-LEVEL conceptual dependencies (e.g. if FastAPI depends on pydantic and typing_extensions, return Python and Pydantic. Do not return trivial utility helpers).
    If it requires a foundational skill (like "JavaScript" for React, "Python" for LangChain, or "Computer Networking" for Docker), include it.
    
    Return EXACTLY in this JSON format:
    {{
        "category": "Backend Framework", 
        "description": "Short summary",
        "relationships": [
            {{ "target": "Python", "type": "DEPENDS_ON", "context": "Core programming language required" }},
            {{ "target": "Pydantic", "type": "DEPENDS_ON", "context": "Used for data validation" }}
        ]
    }}
    """
    
    try:
        from services.llm import call_groq_with_retries
        response = call_groq_with_retries(
            messages=[{"role": "user", "content": prompt}],
            model=model_name,
            temperature=0.1,
            max_tokens=1000,
            response_format={"type": "json_object"}
        )
        return json.loads(response.choices[0].message.content.strip())
    except Exception as e:
        print(f"LLM Classification Error for {tech_name}: {e}")
        # Local fallback if LLM is unavailable
        return {
            "category": "Framework" if (pypi_data or npm_data) else "Concept",
            "description": f"{tech_name} engineering technology",
            "relationships": []
        }

# ---------------------------------------------------------
# 3. Graph Upsertion (Saving Verified Nodes & Synchronizing DAG Edges)
# ---------------------------------------------------------
def upsert_knowledge_graph_node(tech_name: str) -> bool:
    """End-to-end pipeline to acquire, verify, fuse, and insert an emerging node into the Graph DB."""
    clean_name = tech_name.strip()
    if not clean_name:
        return False
        
    # Step 1: Check if already exists in graph
    res = supabase.table("skill_knowledge_graph").select("id, official_docs_url").ilike("normalized_name", clean_name).execute()
    if res.data:
        existing_id = res.data[0]["id"]
        # If docs URL is missing, probe and update it
        if not res.data[0].get("official_docs_url"):
            verification = verify_technology_presence(clean_name)
            if verification.get("official_docs_url"):
                supabase.table("skill_knowledge_graph").update({
                    "official_docs_url": verification["official_docs_url"]
                }).eq("id", existing_id).execute()
        return True
        
    print(f"[{clean_name}] is unknown. Starting Knowledge Fusion verification pipeline...")
    
    # Step 2: Multi-registry probing
    verification = verify_technology_presence(clean_name)
    pypi_data = verification.get("pypi_data", {})
    npm_data = verification.get("npm_data", {})
    gh_data = verification.get("github_data", {})
    confidence_score = verification.get("confidence_score", 60.0)
    docs_url = verification.get("official_docs_url")
    
    # Step 3: LLM Fusion & Prerequisite Extraction Grounded in API context
    fusion_result = classify_and_extract_relationships(clean_name, pypi_data, npm_data, gh_data)
    category = fusion_result.get("category", "Concept")
    relationships = fusion_result.get("relationships", [])
    
    # Step 4: Insert Core Node
    try:
        node_payload = {
            "normalized_name": clean_name,
            "category": category,
            "aliases": [clean_name.lower()],
            "official_docs_url": docs_url
        }
        ins_res = supabase.table("skill_knowledge_graph").insert(node_payload).execute()
        if not ins_res.data:
            return False
        source_id = ins_res.data[0]["id"]
    except Exception as e:
        print(f"Failed to insert node {clean_name}: {e}")
        return False
    
    # Step 5: Insert Edges into BOTH skill_edges and skill_dependencies
    for rel in relationships:
        target_name = rel.get("target", "").strip()
        if not target_name or target_name.lower() == clean_name.lower():
            continue
            
        rel_type = rel.get("type", "DEPENDS_ON")
        context = rel.get("context", "")
        
        # Ensure target node exists
        target_res = supabase.table("skill_knowledge_graph").select("id").ilike("normalized_name", target_name).execute()
        if not target_res.data:
            stub_res = supabase.table("skill_knowledge_graph").insert({
                "normalized_name": target_name,
                "category": "Fundamentals",
                "aliases": [target_name.lower()],
                "official_docs_url": f"https://www.google.com/search?q={target_name.replace(' ', '+')}+documentation"
            }).execute()
            target_id = stub_res.data[0]["id"] if stub_res.data else None
        else:
            target_id = target_res.data[0]["id"]
            
        if not target_id:
            continue
            
        # 5a. Insert into skill_edges
        try:
            supabase.table("skill_edges").upsert({
                "source_skill_id": source_id,
                "target_skill_id": target_id,
                "relationship_type": rel_type,
                "context_metadata": {"reasoning": context, "verification_source": verification.get("primary_source")},
                "confidence_score": confidence_score
            }, on_conflict="source_skill_id,target_skill_id,relationship_type").execute()
        except Exception as e:
            print(f"  -> skill_edges error: {e}")
            
        # 5b. Synchronize with skill_dependencies for DAG topological sorting
        try:
            supabase.table("skill_dependencies").upsert({
                "skill_id": source_id,
                "prerequisite_id": target_id,
                "dependency_type": "strict"
            }, on_conflict="skill_id,prerequisite_id").execute()
            print(f"  -> Linked verified prerequisite: {target_name} -> {clean_name}")
        except Exception as e:
            print(f"  -> skill_dependencies error: {e}")
            
    print(f"Successfully fused and verified [{clean_name}] (Confidence: {confidence_score}%, Source: {verification.get('primary_source')}).")
    return True

if __name__ == "__main__":
    # Test pipeline on emerging tech
    upsert_knowledge_graph_node("vLLM")
