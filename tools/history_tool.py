from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import datetime
import os

DB_URL = "sqlite:///./research_history.db"

Base = declarative_base()

class ResearchHistory(Base):
    __tablename__ = "research_history"

    id = Column(Integer, primary_key=True, index=True)
    topic = Column(String, index=True)
    final_report = Column(Text)
    messages = Column(JSON)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

engine = create_engine(DB_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def init_db():
    Base.metadata.create_all(bind=engine)

def save_research(topic, final_report, messages):
    db = SessionLocal()
    try:
        db_record = ResearchHistory(
            topic=topic,
            final_report=final_report,
            messages=messages
        )
        db.add(db_record)
        db.commit()
        db.refresh(db_record)
        return db_record
    finally:
        db.close()

def get_history():
    db = SessionLocal()
    try:
        return db.query(ResearchHistory).order_by(ResearchHistory.created_at.desc()).all()
    finally:
        db.close()
