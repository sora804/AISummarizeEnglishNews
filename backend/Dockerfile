# python(FastAPI + 取得・要約)用。なぜslim: 画像を小さくして、起動と転送を速くするため。
FROM python:3.13-slim

# なぜuvをコピー: ローカルと同じ uv.lock で、依存の版を固定して入れるため。
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

WORKDIR /app

# なぜ依存を先に入れる: ソースだけ変えたとき、依存の層を再利用して再ビルドを速くするため。
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY . .

# なぜ非root: コンテナが乗っ取られても、被害を小さくするため。
RUN useradd --create-home appuser && chown -R appuser /app
USER appuser

EXPOSE 8000

# なぜ0.0.0.0: コンテナの外(frontend、ホスト)から繋がるようにするため。
CMD ["uv", "run", "--no-dev", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
