from datetime import datetime, timezone
from sqlalchemy import (
    Column, Integer, String, Boolean, Float, DateTime,
    ForeignKey, Text, JSON, BigInteger
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255))
    is_active = Column(Boolean, default=True)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    api_keys = relationship("APIKey", back_populates="user", cascade="all, delete-orphan")


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, nullable=False, index=True)
    description = Column(Text)
    base_url = Column(String(1024), nullable=False)
    path_prefix = Column(String(255), nullable=False, unique=True)
    is_active = Column(Boolean, default=True)

    # Rate limiting config
    rate_limit_per_minute = Column(Integer, default=60)
    burst_multiplier = Column(Float, default=2.0)
    adaptive_enabled = Column(Boolean, default=True)

    # Circuit breaker
    circuit_breaker_threshold = Column(Float, default=0.5)   # failure ratio
    circuit_breaker_window = Column(Integer, default=60)      # seconds
    circuit_open = Column(Boolean, default=False)
    circuit_opened_at = Column(DateTime(timezone=True))

    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    api_keys = relationship("APIKey", back_populates="service")
    request_logs = relationship("RequestLog", back_populates="service", cascade="all, delete-orphan")


class APIKey(Base):
    __tablename__ = "api_keys"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    key_hash = Column(String(64), unique=True, nullable=False, index=True)
    key_prefix = Column(String(10), nullable=False)   # first 8 chars for display
    is_active = Column(Boolean, default=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    service_id = Column(Integer, ForeignKey("services.id"), nullable=True)  # None = all services

    # Per-key overrides
    rate_limit_override = Column(Integer, nullable=True)

    created_at = Column(DateTime(timezone=True), default=utcnow)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    last_used_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="api_keys")
    service = relationship("Service", back_populates="api_keys")
    request_logs = relationship("RequestLog", back_populates="api_key", cascade="all, delete-orphan")


class RequestLog(Base):
    __tablename__ = "request_logs"

    id = Column(BigInteger, primary_key=True, index=True)
    service_id = Column(Integer, ForeignKey("services.id"), nullable=True)
    api_key_id = Column(Integer, ForeignKey("api_keys.id"), nullable=True)

    method = Column(String(10), nullable=False)
    path = Column(String(2048), nullable=False)
    status_code = Column(Integer)
    latency_ms = Column(Float)
    request_size = Column(Integer, default=0)
    response_size = Column(Integer, default=0)
    client_ip = Column(String(45))
    user_agent = Column(String(512))
    rate_limited = Column(Boolean, default=False)
    error = Column(Text)

    timestamp = Column(DateTime(timezone=True), default=utcnow, index=True)

    service = relationship("Service", back_populates="request_logs")
    api_key = relationship("APIKey", back_populates="request_logs")
