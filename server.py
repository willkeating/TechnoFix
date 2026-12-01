import hashlib
import hmac
import json
import math
import mimetypes
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from pymongo import MongoClient, ReturnDocument
from pymongo.errors import DuplicateKeyError, PyMongoError

def connect():
    client = MongoClient(
        os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017"),
        serverSelectionTimeoutMS=5000,
    )
    return client[os.environ.get("TECHNOFIX_DB", "technofix")]
PLACES = {
    "shirwal": (18.1476, 73.9750), "412801": (18.1476, 73.9750),
    "nh48, shirwal": (18.1476, 73.9750), "khandala": (18.045, 74.01),
    "wai": (17.952, 73.89), "pune": (18.52, 73.86),
    "albany": (42.6526, -73.7562), "albany, ny": (42.6526, -73.7562),
    "12203": (42.682, -73.837), "troy": (42.7284, -73.6918),
    "albany ny": (42.6526, -73.7562), "albany, new york": (42.6526, -73.7562),
}

def password_hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600000).hex()

def next_id(db, collection):
    counter = db.counters.find_one_and_update(
        {"_id": collection}, {"$inc": {"value": 1}}, upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return counter["value"]


def initialize(db):
    db.command("ping")
    db.accounts.create_index("email", unique=True)
    db.sessions.create_index("expires", expireAfterSeconds=0)
    db.requests.create_index([("driver", 1), ("_id", -1)])
    db.requests.create_index([("mechanic", 1), ("_id", -1)])
    shops = [
        ("raj", "Raj Auto Care", "Tyres & batteries", 18.170, 73.994, "+91 90000 01001", "Shirwal"),
        ("quick", "Quick Road Service", "Roadside repairs & towing", 18.111, 73.941, "+91 90000 01002", "Shirwal"),
        ("highway", "Highway Helpers", "Diagnostics & engine repair", 18.203, 73.942, "+91 90000 01003", "Shirwal"),
        ("capital", "Capital Demo Auto", "Battery assistance & diagnostics", 42.664, -73.771, "+1 518 555 0142", "Albany, NY"),
    ]
    for slug, name, services, lat, lon, phone, location in shops:
        email = f"{slug}@technofix.test"
        account = db.accounts.find_one({"email": email})
        if account is None:
            salt = secrets.token_hex(16)
            account = db.accounts.find_one_and_update(
                {"email": email},
                {"$setOnInsert": {"_id": next_id(db, "accounts"), "email": email,
                    "name": name, "role": "mechanic", "salt": salt,
                    "hash": password_hash("DemoRepair42!", salt)}},
                upsert=True, return_document=ReturnDocument.AFTER,
            )
        db.profiles.update_one(
            {"_id": account["_id"]},
            {"$setOnInsert": {"name": name, "services": services, "location": location,
                "phone": phone, "lat": lat, "lon": lon}},
            upsert=True,
        )


def public_document(document):
    return {"id": document["_id"], **{key: value for key, value in document.items() if key != "_id"}}


class Problem(Exception):
    def __init__(self, message, status=400):
        self.message, self.status = message, status

def required(data, *keys):
    values = [data.get(key, "") for key in keys]
    if any(not isinstance(value, str) or not value.strip() or len(value) > 2000 for value in values):
        raise Problem("Complete all required fields before continuing.")
    return [value.strip() for value in values]

def coordinates(data):
    if "lat" in data and "lon" in data:
        lat, lon = data["lat"], data["lon"]
        if type(lat) in (float,int) and type(lon) in (float,int) and abs(lat) <= 90 and abs(lon) <= 180:
            return lat, lon
    query = " ".join(str(data.get("location", "")).casefold().split())
    query = re.sub(r"\s*,\s*", ", ", query)
    result = PLACES.get(query)
    if result is None:
        raise Problem("This prototype uses sample locations. Enter Shirwal, 412801, Albany, NY, or 12203 to find demo shops. You can also use current location.")
    return result

def distance(lat, lon, profile):
    phi, other = math.radians(lat), math.radians(profile["lat"])
    delta = math.radians(profile["lon"] - lon)
    a = math.sin((other-phi)/2)**2 + math.cos(phi)*math.cos(other)*math.sin(delta/2)**2
    return 6371 * 2 * math.asin(math.sqrt(min(1, a)))

class API(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path.startswith("/api/"):
            self.handle_api()
            return

        build = Path(__file__).resolve().parent / "dist"
        if path == "/":
            asset = build / "index.html"
        elif path == "/technofix-mark.png" or path.startswith("/assets/"):
            asset = (build / path.lstrip("/")).resolve()
            if not asset.is_relative_to(build / "assets") and asset != build / "technofix-mark.png":
                self.send_error(404)
                return
        else:
            self.send_error(404)
            return

        try:
            body = asset.read_bytes()
        except OSError:
            self.send_error(404, "Frontend file unavailable. Run the Vite build first.")
            return
        self.send_response(200)
        content_type = mimetypes.guess_type(asset.name)[0] or "application/octet-stream"
        if asset.suffix == ".js":
            content_type = "text/javascript"
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_POST(self):
        self.handle_api()
    def handle_api(self):
        cookie = None
        try:
            data = {}
            if self.command == "POST":
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 <= length <= 16384:
                    raise Problem("Request is too large.", 413)
                data = json.loads(self.rfile.read(length) or "{}")
                if not isinstance(data, dict):
                    raise Problem("Invalid form data.")
            jar = SimpleCookie(self.headers.get("Cookie", ""))
            token = jar["tf_session"].value if "tf_session" in jar else ""
            result, cookie = self.dispatch(self.server.database, token, self.path, data)
            status = 200
        except Problem as error:
            status, result = error.status, {"error": error.message}
        except (ValueError, TypeError):
            status, result = 400, {"error": "Invalid form data."}
        except PyMongoError as error:
            self.log_error("%s", error)
            status, result = 500, {"error": "Could not save or load data. Try again."}
        body = json.dumps(result).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if cookie is not None:
            age = 86400 if cookie else 0
            self.send_header("Set-Cookie", f"tf_session={cookie}; HttpOnly; SameSite=Strict; Path=/; Max-Age={age}")
        self.end_headers()
        self.wfile.write(body)

    def dispatch(self, db, token, path, data):
        now = datetime.now(timezone.utc)
        session = db.sessions.find_one({"_id": token, "expires": {"$gt": now}}) if token else None
        account = db.accounts.find_one({"_id": session["owner"]}) if session else None
        user = {"id": account["_id"], **{key: account[key] for key in ("name", "email", "role")}} if account else None
        method = self.command
        if (method, path) == ("GET", "/api/session"):
            return {"user": user}, None

        if method == "POST" and path in ("/api/register", "/api/login"):
            email, password = required(data, "email", "password")
            email = email.lower()
            if path == "/api/register":
                name, role = required(data, "name", "role")
                if role not in ("driver", "mechanic") or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) or len(password) < 8:
                    raise Problem("Enter a valid email and a password of at least 8 characters.")
                salt = secrets.token_hex(16)
                owner = next_id(db, "accounts")
                try:
                    db.accounts.insert_one({"_id": owner, "name": name, "email": email,
                        "salt": salt, "hash": password_hash(password, salt), "role": role})
                except DuplicateKeyError:
                    raise Problem("This email is already registered. Log in or use another email.", 409)
            else:
                account = db.accounts.find_one({"email": email})
                if not account or not hmac.compare_digest(account["hash"], password_hash(password, account["salt"])):
                    raise Problem("Email or password is incorrect. Please try again.", 401)
                owner, name, role = account["_id"], account["name"], account["role"]
            new_token = secrets.token_urlsafe(32)
            db.sessions.insert_one({"_id": new_token, "owner": owner, "expires": now + timedelta(days=1)})
            db.sessions.delete_one({"_id": token})
            return {"user": {"id": owner, "name": name, "email": email, "role": role}}, new_token

        if (method, path) == ("POST", "/api/logout"):
            db.sessions.delete_one({"_id": token})
            return {}, ""

        if (method, path) == ("POST", "/api/search"):
            lat, lon = coordinates(data)
            matches = []
            for profile in db.profiles.find():
                kilometers = distance(lat, lon, profile)
                if kilometers <= 15:
                    matches.append(dict(public_document(profile), distance=kilometers))
            return {"profiles": sorted(matches, key=lambda profile: (profile["distance"], profile["id"]))}, None

        if not user:
            raise Problem("Sign in to continue.", 401)
        owner, role = user["id"], user["role"]
        if (method, path) == ("GET", "/api/requests"):
            field = "driver" if role == "driver" else "mechanic"
            requests = []
            for item in db.requests.find({field: owner}).sort("_id", -1):
                profile = db.profiles.find_one({"_id": item["mechanic"]})
                customer = db.accounts.find_one({"_id": item["driver"]}, {"name": 1})
                requests.append(dict(public_document(item), shop=profile["name"],
                    phone=profile["phone"], customer=customer["name"]))
            return {"requests": requests}, None

        if role == "driver" and (method, path) == ("POST", "/api/requests"):
            car, problem, location = required(data, "car", "problem", "location")
            mechanic = data.get("mechanic")
            profile = db.profiles.find_one({"_id": mechanic}) if type(mechanic) is int else None
            if not profile:
                raise Problem("Choose an available mechanic.")
            ref = next_id(db, "requests")
            db.requests.insert_one({"_id": ref, "driver": owner, "mechanic": mechanic,
                "car": car, "problem": problem, "location": location,
                "status": "Pending", "created": now.isoformat(), "responded": None})
            return {"id": ref, "shop": profile["name"]}, None

        if role == "mechanic" and path == "/api/profile":
            profile = db.profiles.find_one({"_id": owner})
            if method == "POST":
                name, services, location, phone = required(data, "name", "services", "location", "phone")
                if not re.fullmatch(r"[+\d ()-]{7,24}", phone) or not 7 <= sum(c.isdigit() for c in phone) <= 15:
                    raise Problem("Enter a valid phone number.")
                if profile and profile["location"].lower() == location.lower():
                    lat, lon = profile["lat"], profile["lon"]
                else:
                    lat, lon = coordinates(data)
                profile = db.profiles.find_one_and_update({"_id": owner},
                    {"$set": {"name": name, "services": services, "location": location,
                        "phone": phone, "lat": lat, "lon": lon}},
                    upsert=True, return_document=ReturnDocument.AFTER)
            return {"profile": public_document(profile) if profile else None}, None

        if role == "mechanic" and (method, path) == ("POST", "/api/decision"):
            decision, ref = data.get("status"), data.get("id")
            if decision not in ("Accepted", "Declined") or type(ref) is not int:
                raise Problem("Choose Accept or Decline.")
            changed = db.requests.update_one({"_id": ref, "mechanic": owner, "status": "Pending"},
                {"$set": {"status": decision, "responded": now.isoformat()}})
            if not changed.modified_count:
                item = db.requests.find_one({"_id": ref, "mechanic": owner})
                if not item:
                    raise Problem("Request unavailable.", 404)
                raise Problem(f"This request has already been answered. Status: {item['status']}.", 409)
            return {"status": decision}, None
        raise Problem("This action is unavailable for your account.", 403)


if __name__ == "__main__":
    database = connect()
    try:
        initialize(database)
    except PyMongoError as error:
        raise SystemExit("MongoDB is unavailable. Start mongod or configure MONGODB_URI.") from error
    port = int(os.environ.get("TECHNOFIX_API_PORT", "8787"))
    with ThreadingHTTPServer(("127.0.0.1", port), API) as server:
        server.database = database
        print(f"TechnoFix API listening on 127.0.0.1:{port} with MongoDB", flush=True)
        server.serve_forever()
