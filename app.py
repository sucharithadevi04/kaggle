import time
import requests
import feedparser
import re
from html.parser import HTMLParser
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# In-memory cache for release notes
# Structure: { "data": [...], "timestamp": float }
cache = {
    "data": None,
    "timestamp": 0
}

# Cache duration: 10 minutes (600 seconds)
CACHE_DURATION = 600

class MLStripper(HTMLParser):
    def __init__(self):
        super().__init__()
        self.reset()
        self.fed = []
    def handle_data(self, d):
        self.fed.append(d)
    def get_data(self):
        return ''.join(self.fed)

def strip_tags(html):
    s = MLStripper()
    s.feed(html)
    return s.get_data()

def fetch_and_parse_releases():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
    
    try:
        response = requests.get(url, headers=headers, timeout=15)
        response.raise_for_status()
        xml_data = response.text
    except Exception as e:
        # Fallback to direct parsing with feedparser
        print(f"Error fetching with requests: {e}. Falling back to direct feedparser load.")
        xml_data = url

    feed = feedparser.parse(xml_data)
    
    if not feed.entries:
        if hasattr(feed, 'bozo_exception') and feed.bozo_exception:
            raise Exception(f"Failed to parse feed: {feed.bozo_exception}")
        return []

    parsed_updates = []
    
    for entry_idx, entry in enumerate(feed.entries):
        date_str = entry.title if entry.title else "Unknown Date"
        link = entry.link if entry.link else "https://cloud.google.com/bigquery/docs/release-notes"
        
        content_html = ""
        if hasattr(entry, 'content') and entry.content:
            content_html = entry.content[0].value
        elif hasattr(entry, 'summary'):
            content_html = entry.summary
            
        if not content_html:
            continue
            
        # Split by H3 tags
        parts = re.split(r'(<h3>.*?</h3>)', content_html)
        
        # Parse first part if it contains text before any H3
        first_part = parts[0].strip()
        if first_part:
            clean_first = strip_tags(first_part).strip()
            if clean_first:
                parsed_updates.append({
                    "id": f"{entry_idx}_0",
                    "date": date_str,
                    "type": "Update",
                    "content_html": first_part,
                    "content_text": clean_first,
                    "link": link
                })
        
        update_idx = 1
        for i in range(1, len(parts), 2):
            header = parts[i]
            match = re.search(r'<h3>(.*?)</h3>', header)
            update_type = match.group(1) if match else "Update"
            
            body = parts[i+1] if i+1 < len(parts) else ""
            clean_body = strip_tags(body).strip()
            
            # Remove redundant newlines or whitespace
            clean_body = " ".join(clean_body.split())
            
            full_html = f"{header}\n{body}"
            
            parsed_updates.append({
                "id": f"{entry_idx}_{update_idx}",
                "date": date_str,
                "type": update_type,
                "content_html": full_html,
                "content_text": clean_body,
                "link": link
            })
            update_idx += 1
            
    return parsed_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if not force_refresh and cache["data"] is not None and (current_time - cache["timestamp"]) < CACHE_DURATION:
        return jsonify({
            "status": "success",
            "source": "cache",
            "cached_at": cache["timestamp"],
            "data": cache["data"]
        })
        
    try:
        data = fetch_and_parse_releases()
        cache["data"] = data
        cache["timestamp"] = current_time
        
        return jsonify({
            "status": "success",
            "source": "network",
            "data": data
        })
    except Exception as e:
        if cache["data"] is not None:
            return jsonify({
                "status": "warning",
                "message": f"Failed to fetch live data ({str(e)}). Returning cached data.",
                "source": "cache_stale",
                "cached_at": cache["timestamp"],
                "data": cache["data"]
            })
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
