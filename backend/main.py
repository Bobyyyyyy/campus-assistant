from fastapi import FastAPI

app = FastAPI(title="Campus Assistant API")


@app.get("/")
def read_root():
    return {"status": "ok", "message": "FastAPI is running"}


@app.get("/ping")
def ping():
    return {"ping": "pong"}