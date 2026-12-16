#!/usr/bin/env python3
"""Seed the local Rocket.Chat 9.0 lab with users, a channel, and varied messages."""
import io
import json
import sys
import time

import requests

BASE = "http://localhost:3300"
ADMIN = ("otto-admin", "lab-pass-otto-9")

USERS = [
    # username, name, password
    ("nima", "Nima Karimi", "lab-pass-nima"),
    ("sara", "Sara Ahmadi", "lab-pass-sara"),
    ("reza", "Reza Mousavi", "lab-pass-reza"),
    ("marjan", "Marjan Tehrani", "lab-pass-marjan"),
]


def login(user, pw):
    r = requests.post(f"{BASE}/api/v1/login", json={"user": user, "password": pw}, timeout=20)
    r.raise_for_status()
    d = r.json()["data"]
    return {"X-Auth-Token": d["authToken"], "X-User-Id": d["userId"]}, d["userId"]


def main():
    admin, admin_id = login(*ADMIN)
    ids = {}
    for username, name, pw in USERS:
        r = requests.post(
            f"{BASE}/api/v1/users.create",
            headers=admin,
            json={
                "username": username,
                "name": name,
                "email": f"{username}@lab.local",
                "password": pw,
                "roles": ["user"],
                "verified": True,
            },
            timeout=20,
        )
        if r.status_code == 200:
            ids[username] = r.json()["user"]["_id"]
        else:
            ids[username] = requests.get(
                f"{BASE}/api/v1/users.info",
                headers=admin,
                params={"username": username},
                timeout=20,
            ).json()["user"]["_id"]
        print("user", username, ids[username])

    # replace admin login for channel creation
    admin, admin_id = login(*ADMIN)

    ch = requests.post(
        f"{BASE}/api/v1/channels.create",
        headers=admin,
        json={"name": "general-lab", "members": list(ids.keys())},
        timeout=20,
    )
    print("channels.create ->", ch.status_code, ch.text[:120])
    if ch.status_code != 200:
        rid = requests.get(
            f"{BASE}/api/v1/channels.info",
            headers=admin,
            params={"roomName": "general-lab"},
            timeout=20,
        ).json()["channel"]["_id"]
    else:
        ch.raise_for_status()
        rid = ch.json()["channel"]["_id"]
    print("channel", rid)

    dm = requests.post(
        f"{BASE}/api/v1/im.create",
        headers=admin,
        json={"usernames": "nima,sara"},
        timeout=20,
    )
    dm_rid = dm.json()["room"]["_id"]
    print("dm", dm_rid)

    tokens = {u: login(u, p)[0] for u, _n, p in USERS}

    def post(username, text, rid=None, extra=None):
        body = {"roomId": rid or dm_rid, "text": text}
        if extra:
            body.update(extra)
        r = requests.post(f"{BASE}/api/v1/chat.postMessage", headers=tokens[username], json=body, timeout=20)
        if r.status_code != 200:
            print("  ! post failed", r.status_code, r.text[:200])
            return None
        return r.json()["message"]["_id"]

    # upload an image and a pdf to exercise attachments
    def upload(username, filename, content, mime):
        h = tokens[username]
        r = requests.post(
            f"{BASE}/api/v1/rooms.media/{dm_rid}",
            headers=h,
            files={"file": (filename, io.BytesIO(content), mime)},
            timeout=30,
        )
        r.raise_for_status()
        f = r.json()["file"]
        c = requests.post(
            f"{BASE}/api/v1/rooms.mediaConfirm/{dm_rid}/{f['_id']}",
            headers=h,
            json={"description": filename},
            timeout=20,
        )
        c.raise_for_status()
        return f["_id"]

    # --- channel conversation -------------------------------------------------
    post("sara", "سلام بچه‌ها 👋 جلسهٔ فردا ساعت ۱۰ صبح برگزار می‌شه. لطفاً همه حاضر باشن.", rid=rid)
    time.sleep(0.4)
    post("reza", "من هستم ✅ لینک جلسه رو اینجا می‌ذاری؟", rid=rid)
    time.sleep(0.4)
    post("sara", "آره، لینکش رو تو کانال داخلی می‌ذارم.", rid=rid)
    time.sleep(0.4)
    m_code = post("nima", "این اسکریپت رو دیشب نوشتم، نظرتون چیه؟\n```js\nconst retry = async (fn, n = 3) => {\n  for (let i = 0; i < n; i++) {\n    try { return await fn(); } catch (e) { if (i === n - 1) throw e; }\n  }\n};\n```", rid=rid)
    time.sleep(0.4)
    post("marjan", "به‌نظرم برای گزارش ماهانه باید یه خلاصهٔ کوتاه هم بسازیم که مدیرعامل راحت بخونه. آمار فروش سه ماه گذشته نشون می‌ده که رشد ۱۸ درصدی داشتیم، ولی هزینهٔ پشتیبانی هم به‌شدت بالا رفته و باید برای اون یه فکری بکنیم. من تا آخر هفته یه اسلاید آماده می‌کنم و توی جلسه ارائه می‌دم.", rid=rid)
    time.sleep(0.4)
    post("nima", "عالیه 👌", rid=rid)
    if m_code:
        requests.post(
            f"{BASE}/api/v1/chat.react",
            headers=tokens["sara"],
            json={"messageId": m_code, "emoji": ":thumbsup:"},
            timeout=20,
        )
        requests.post(
            f"{BASE}/api/v1/chat.react",
            headers=tokens["reza"],
            json={"messageId": m_code, "emoji": ":rocket:"},
            timeout=20,
        )
    time.sleep(0.3)
    post("reza", "یه سؤال: نسخهٔ بعدی کی ریلیز می‌شه؟", rid=rid)
    time.sleep(0.3)
    post("sara", "پنج‌شنبه، اگه تست‌ها سبز باشن.", rid=rid, extra={"attachments": [{"message_link": m_code, "text": "این همون اسکریپت بود", "author_name": "Nima Karimi", "ts": "2026-12-13T09:22:00.000Z"}]} if m_code else None)

    # --- DM conversation with media ------------------------------------------
    try:
        from PIL import Image, ImageDraw
        img = Image.new("RGB", (900, 520), (24, 34, 50))
        d = ImageDraw.Draw(img)
        for i in range(0, 900, 60):
            d.line([(i, 0), (i, 520)], fill=(32, 46, 66))
        d.rectangle([80, 120, 820, 400], outline=(120, 190, 255), width=4)
        d.text((120, 160), "BILLING DASHBOARD\nMRR +18%\nCHURN -2.1%", fill=(235, 245, 255))
        buf = io.BytesIO()
        img.save(buf, "PNG")
        upload("sara", "billing-dashboard.png", buf.getvalue(), "image/png")
        time.sleep(1.0)
    except Exception as e:  # noqa: BLE001
        print("image upload skipped:", e)

    post("sara", "این داشبورد جدید صورتحساب‌هاست، خوشگل شده نه؟ 😍")
    time.sleep(0.4)
    post("nima", "خیلی خوب شده! فقط رنگ دکمه‌ها رو یه کم تیره‌تر کنیم بهتره.")
    time.sleep(0.4)
    post("sara", "باشه، امشب درستش می‌کنم. شب بخیر 🌙")
    time.sleep(0.4)
    post("nima", "شب بخیر 👋")

    print(json.dumps({"rid": rid, "dm_rid": dm_rid, "users": ids}, indent=1))


if __name__ == "__main__":
    sys.exit(main())
