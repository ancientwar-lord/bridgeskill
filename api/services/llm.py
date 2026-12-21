import threading

from openai import OpenAI

from api.config import Settings
from api.exceptions import ConfigError

_client_lock = threading.Lock()
_shared_client: OpenAI | None = None
_shared_client_key: tuple[str, str, float, int] | None = None


def get_llm_client(settings: Settings) -> OpenAI:
    global _shared_client, _shared_client_key

    if not settings.has_nebius_key:
        raise ConfigError("NEBIUS_API_KEY is not configured.")

    api_key = settings.nebius_api_key.get_secret_value()
    key = (
        api_key,
        settings.nebius_base_url,
        settings.llm_timeout_sec,
        settings.llm_max_retries,
    )
    with _client_lock:
        if _shared_client is None or _shared_client_key != key:
            if _shared_client is not None:
                _shared_client.close()
            _shared_client = OpenAI(
                api_key=key[0],
                base_url=key[1],
                timeout=key[2],
                max_retries=key[3],
            )
            _shared_client_key = key
        return _shared_client


def close_llm_client() -> None:
    global _shared_client, _shared_client_key
    with _client_lock:
        if _shared_client is not None:
            _shared_client.close()
            _shared_client = None
            _shared_client_key = None
