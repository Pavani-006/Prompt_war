import json
import sqlite3
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.config import get_settings
from app.core.security import init_firebase_admin


class BaseRepository:
    mode: str = "sqlite_fallback"

    def save_item(self, item: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    def get_item(self, item_id: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    def list_items(self) -> List[Dict[str, Any]]:
        raise NotImplementedError

    def find_item_by_idempotency(self, uid: str, key: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    def save_match(self, match: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    def get_match(self, match_id: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    def list_matches(self) -> List[Dict[str, Any]]:
        raise NotImplementedError

    def save_verification(self, verification: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    def get_verification(self, verification_id: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    def get_verification_by_match(self, match_id: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    def list_verifications(self) -> List[Dict[str, Any]]:
        raise NotImplementedError

    def save_notification(self, notification: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    def get_notification(self, notification_id: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError

    def list_notifications_for_user(self, uid: str) -> List[Dict[str, Any]]:
        raise NotImplementedError

    def save_config(self, key: str, value: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError

    def get_config(self, key: str) -> Optional[Dict[str, Any]]:
        raise NotImplementedError


class SQLiteRepository(BaseRepository):
    mode = "sqlite_fallback"

    def __init__(self, db_path: str):
        self.db_path = db_path
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._lock:
            with self._connect() as conn:
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS items (
                        id TEXT PRIMARY KEY,
                        reporter_uid TEXT NOT NULL,
                        idempotency_key TEXT,
                        created_at TEXT NOT NULL,
                        payload TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_items_idemp ON items(reporter_uid, idempotency_key);

                    CREATE TABLE IF NOT EXISTS matches (
                        id TEXT PRIMARY KEY,
                        lost_item_id TEXT NOT NULL,
                        found_item_id TEXT NOT NULL,
                        created_at TEXT NOT NULL,
                        payload TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS verifications (
                        id TEXT PRIMARY KEY,
                        match_id TEXT UNIQUE NOT NULL,
                        created_at TEXT NOT NULL,
                        payload TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS notifications (
                        id TEXT PRIMARY KEY,
                        recipient_uid TEXT NOT NULL,
                        created_at TEXT NOT NULL,
                        payload TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(recipient_uid);

                    CREATE TABLE IF NOT EXISTS configs (
                        key TEXT PRIMARY KEY,
                        payload TEXT NOT NULL
                    );
                    """
                )

    def save_item(self, item: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            with self._connect() as conn:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO items (id, reporter_uid, idempotency_key, created_at, payload)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        item["id"],
                        item["reporter_uid"],
                        item.get("idempotency_key"),
                        item["created_at"],
                        json.dumps(item),
                    ),
                )
        return item

    def get_item(self, item_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                row = conn.execute("SELECT payload FROM items WHERE id = ?", (item_id,)).fetchone()
                return json.loads(row["payload"]) if row else None

    def list_items(self) -> List[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                rows = conn.execute("SELECT payload FROM items ORDER BY created_at DESC").fetchall()
                return [json.loads(r["payload"]) for r in rows]

    def find_item_by_idempotency(self, uid: str, key: str) -> Optional[Dict[str, Any]]:
        if not key:
            return None
        with self._lock:
            with self._connect() as conn:
                row = conn.execute(
                    "SELECT payload FROM items WHERE reporter_uid = ? AND idempotency_key = ?",
                    (uid, key),
                ).fetchone()
                return json.loads(row["payload"]) if row else None

    def save_match(self, match: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            with self._connect() as conn:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO matches (id, lost_item_id, found_item_id, created_at, payload)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        match["id"],
                        match["lost_item_id"],
                        match["found_item_id"],
                        match["created_at"],
                        json.dumps(match),
                    ),
                )
        return match

    def get_match(self, match_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                row = conn.execute("SELECT payload FROM matches WHERE id = ?", (match_id,)).fetchone()
                return json.loads(row["payload"]) if row else None

    def list_matches(self) -> List[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                rows = conn.execute("SELECT payload FROM matches ORDER BY created_at DESC").fetchall()
                return [json.loads(r["payload"]) for r in rows]

    def save_verification(self, verification: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            with self._connect() as conn:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO verifications (id, match_id, created_at, payload)
                    VALUES (?, ?, ?, ?)
                    """,
                    (
                        verification["id"],
                        verification["match_id"],
                        verification["created_at"],
                        json.dumps(verification),
                    ),
                )
        return verification

    def get_verification(self, verification_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                row = conn.execute(
                    "SELECT payload FROM verifications WHERE id = ?", (verification_id,)
                ).fetchone()
                return json.loads(row["payload"]) if row else None

    def get_verification_by_match(self, match_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                row = conn.execute(
                    "SELECT payload FROM verifications WHERE match_id = ?", (match_id,)
                ).fetchone()
                return json.loads(row["payload"]) if row else None

    def list_verifications(self) -> List[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                rows = conn.execute(
                    "SELECT payload FROM verifications ORDER BY created_at DESC"
                ).fetchall()
                return [json.loads(r["payload"]) for r in rows]

    def save_notification(self, notification: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            with self._connect() as conn:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO notifications (id, recipient_uid, created_at, payload)
                    VALUES (?, ?, ?, ?)
                    """,
                    (
                        notification["id"],
                        notification["recipient_uid"],
                        notification["created_at"],
                        json.dumps(notification),
                    ),
                )
        return notification

    def get_notification(self, notification_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                row = conn.execute(
                    "SELECT payload FROM notifications WHERE id = ?", (notification_id,)
                ).fetchone()
                return json.loads(row["payload"]) if row else None

    def list_notifications_for_user(self, uid: str) -> List[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                rows = conn.execute(
                    "SELECT payload FROM notifications WHERE recipient_uid = ? ORDER BY created_at DESC",
                    (uid,),
                ).fetchall()
                return [json.loads(r["payload"]) for r in rows]

    def save_config(self, key: str, value: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            with self._connect() as conn:
                conn.execute(
                    "INSERT OR REPLACE INTO configs (key, payload) VALUES (?, ?)",
                    (key, json.dumps(value)),
                )
        return value

    def get_config(self, key: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            with self._connect() as conn:
                row = conn.execute("SELECT payload FROM configs WHERE key = ?", (key,)).fetchone()
                return json.loads(row["payload"]) if row else None


class FirestoreRepository(BaseRepository):
    mode = "firestore"

    def __init__(self, fb_app: Any):
        from firebase_admin import firestore  # type: ignore[import-not-found]

        self.db = firestore.client(app=fb_app)

    def save_item(self, item: Dict[str, Any]) -> Dict[str, Any]:
        self.db.collection("items").document(item["id"]).set(item)
        return item

    def get_item(self, item_id: str) -> Optional[Dict[str, Any]]:
        doc = self.db.collection("items").document(item_id).get()
        return doc.to_dict() if doc.exists else None

    def list_items(self) -> List[Dict[str, Any]]:
        docs = self.db.collection("items").stream()
        items = [d.to_dict() for d in docs]
        items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return items

    def find_item_by_idempotency(self, uid: str, key: str) -> Optional[Dict[str, Any]]:
        if not key:
            return None
        docs = (
            self.db.collection("items")
            .where("reporter_uid", "==", uid)
            .where("idempotency_key", "==", key)
            .limit(1)
            .stream()
        )
        for d in docs:
            return d.to_dict()
        return None

    def save_match(self, match: Dict[str, Any]) -> Dict[str, Any]:
        self.db.collection("matches").document(match["id"]).set(match)
        return match

    def get_match(self, match_id: str) -> Optional[Dict[str, Any]]:
        doc = self.db.collection("matches").document(match_id).get()
        return doc.to_dict() if doc.exists else None

    def list_matches(self) -> List[Dict[str, Any]]:
        docs = self.db.collection("matches").stream()
        matches = [d.to_dict() for d in docs]
        matches.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return matches

    def save_verification(self, verification: Dict[str, Any]) -> Dict[str, Any]:
        self.db.collection("verifications").document(verification["id"]).set(verification)
        return verification

    def get_verification(self, verification_id: str) -> Optional[Dict[str, Any]]:
        doc = self.db.collection("verifications").document(verification_id).get()
        return doc.to_dict() if doc.exists else None

    def get_verification_by_match(self, match_id: str) -> Optional[Dict[str, Any]]:
        docs = (
            self.db.collection("verifications")
            .where("match_id", "==", match_id)
            .limit(1)
            .stream()
        )
        for d in docs:
            return d.to_dict()
        return None

    def list_verifications(self) -> List[Dict[str, Any]]:
        docs = self.db.collection("verifications").stream()
        items = [d.to_dict() for d in docs]
        items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return items

    def save_notification(self, notification: Dict[str, Any]) -> Dict[str, Any]:
        self.db.collection("notifications").document(notification["id"]).set(notification)
        return notification

    def get_notification(self, notification_id: str) -> Optional[Dict[str, Any]]:
        doc = self.db.collection("notifications").document(notification_id).get()
        return doc.to_dict() if doc.exists else None

    def list_notifications_for_user(self, uid: str) -> List[Dict[str, Any]]:
        docs = (
            self.db.collection("notifications")
            .where("recipient_uid", "==", uid)
            .stream()
        )
        items = [d.to_dict() for d in docs]
        items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return items

    def save_config(self, key: str, value: Dict[str, Any]) -> Dict[str, Any]:
        self.db.collection("configs").document(key).set(value)
        return value

    def get_config(self, key: str) -> Optional[Dict[str, Any]]:
        doc = self.db.collection("configs").document(key).get()
        return doc.to_dict() if doc.exists else None


_repo_instance: Optional[BaseRepository] = None


def get_repository() -> BaseRepository:
    global _repo_instance
    if _repo_instance is not None:
        return _repo_instance

    fb_app = init_firebase_admin()
    if fb_app is not None:
        try:
            _repo_instance = FirestoreRepository(fb_app)
            return _repo_instance
        except Exception:
            pass

    settings = get_settings()
    _repo_instance = SQLiteRepository(settings.sqlite_db_path)
    return _repo_instance


def reset_repository_cache(repo: Optional[BaseRepository] = None) -> None:
    global _repo_instance
    _repo_instance = repo
