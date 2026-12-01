"""Copy an older TechnoFix SQLite database into an empty MongoDB database."""
import argparse
import sqlite3
from contextlib import closing
from pathlib import Path

from server import connect, initialize


def migrate(source):
    database = connect()
    collections = ("accounts", "profiles", "requests")
    if any(database[name].find_one() for name in collections):
        raise SystemExit("Set TECHNOFIX_DB to an empty database before importing.")

    with closing(sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True)) as old:
        old.row_factory = sqlite3.Row
        for name in collections:
            records = []
            for row in old.execute(f"SELECT * FROM {name}"):
                record = dict(row)
                record["_id"] = record.pop("id")
                records.append(record)
            if records:
                database[name].insert_many(records)
                if name in ("accounts", "requests"):
                    database.counters.update_one(
                        {"_id": name},
                        {"$max": {"value": max(record["_id"] for record in records)}},
                        upsert=True,
                    )

    initialize(database)
    print(f"Imported accounts, profiles, and requests into {database.name}. Sign in again.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    migrate(parser.parse_args().source)
