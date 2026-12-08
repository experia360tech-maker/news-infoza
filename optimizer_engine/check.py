import os
from dotenv import load_dotenv
from pymongo import MongoClient
load_dotenv()

link = "https://example.com/test-marathi-3"
client = MongoClient(os.getenv("MONGO_URI_MAIN"))
print("Optimizer writes to database:", client.get_database().name)

for name in ["test", "main"]:
    doc = client[name]["serving_articles"].find_one({"link": link})
    print(f"serving_articles in '{name}':", "FOUND, language =" if doc else "not found", doc.get("language") if doc else "")

opt = MongoClient(os.getenv("MONGO_URI_OPTIMIZER")).get_database()
print("Last moderation results:")
for d in opt["moderation_log"].find().sort("timestamp", -1).limit(3):
    print(" -", d.get("article_headline"), "=>", d.get("verdict"))
