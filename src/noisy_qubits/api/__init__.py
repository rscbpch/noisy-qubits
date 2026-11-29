"""The website's API. Start it with: uv run uvicorn noisy_qubits.api:app --reload"""
from .app import app

__all__ = ["app"]