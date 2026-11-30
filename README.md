# Noisy Qubits

How much noise can a quantum algorithm take before it stops working?

This project runs quantum algorithms (built with Qiskit) on a noisy simulator, tells you if they still pass, and tries to rescue the ones that fail. The website is only a welcome page so far.

## Folders

- `notebooks/` – Jupyter notebooks where we explain and experiment
- `src/noisy_qubits/` – the Python package the notebooks use
  - `algorithms/` – one file per algorithm
  - `noise/` – noise models and the slider
  - `mitigation/` – error handling
  - `experiments/` – the noise table experiment (`docs/noise-table.md`)
- `frontend/` – the website
- `tests/`

## Run it

You need [uv](https://docs.astral.sh/uv/) for the Python side and [Node.js](https://nodejs.org/) 20.19+ or 22.12+ for the website.

After every `git pull`, run `uv sync` and `npm install` (in `frontend/`) again:
someone may have added a package.

### Notebooks and Python code

From the project root:

1. Install: `uv sync`
2. Open the notebooks: `uv run jupyter lab`
3. Run the tests: `uv run pytest`

### Website

The website shows fake data until you point it at the Python API. You need two terminals.

Terminal 1, the API (from the project root):

1. Install: `uv sync`
2. Start it: `uv run uvicorn noisy_qubits.api:app --reload`
3. It prints `Uvicorn running on http://127.0.0.1:8000`. Leave it running.

Terminal 2, the website:

1. Go to the website folder: `cd frontend`
2. Install: `npm install`
3. First time only, turn off fake data: `cp .env.example .env.local`, then set
   `VITE_USE_MOCK=false` in `.env.local`. Git ignores this file, so everyone makes their own.
4. Start it: `npm run dev`
5. Open the address it prints, usually http://localhost:5173
6. Stop either server with `Ctrl+C`

With `VITE_USE_MOCK=true` (the default) the website runs without Python, on made-up numbers.
That is fine for working on the layout, but the results are not real.

If a run fails with an API error, check that terminal 1 is still running.
