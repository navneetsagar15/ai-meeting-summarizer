# AI Meeting Notes Summarizer & Sharer

An AI-powered meeting notes summarizer and sharer web application that generates concise meeting summaries from transcripts using Groq or OpenAI, stores them in a SQLite database, and provides shareable summary links.

## Live Server

`https://ai-meeting-summarizer-frontend-jy1c.onrender.com/`

---

## Features

- Generate concise, well-structured meeting summaries from raw transcripts or uploaded files (.txt, .md).
- Save and retrieve summaries via RESTful API.
- Publicly share summaries rendered as Markdown in HTML.
- Basic admin authentication for protected endpoints.
- Rate limiting and usage logging for API requests.
- Email summaries via SMTP (optional).

---

## Prerequisites

- Node.js (v18 or higher)
- Groq API key or OpenAI API key
- SMTP credentials (optional, for email functionality)

---

## Installation & Setup

1.  **Clone the repository**
2.  **Install dependencies**
    ```
    npm install
    ```
3.  **Configure environment variables**
    -   Copy `.env.example` to `.env`
        ```
        cp .env.example .env
        ```
    -   Edit `.env` and set at least one AI provider key:
        ```
        Choose one API key:
        GROQ_API_KEY=your_groq_api_key_here
        or
        OPENAI_API_KEY=your_openai_api_key_here

        # Optional model settings
        GROQ_MODEL=llama-3.3-70b-versatile
        OPENAI_MODEL=gpt-4o-mini

        # Server settings
        PORT=8080
        CORS_ORIGIN=http://localhost:5173

        # SMTP (optional, for email functionality)
        SMTP_HOST=smtp.gmail.com
        SMTP_PORT=587
        SMTP_SECURE=false
        SMTP_USER=your_email@example.com
        SMTP_PASS=your_email_password
        SMTP_FROM="AI Notetaker <your_email@example.com>"

        # Admin credentials for basic auth
        ADMIN_USER=admin
        ADMIN_PASS=changeme

        # Rate limiting and security secrets
        RATE_LIMIT=100
        AUTH_SECRET=some_random_long_secret

        # Database path
        DATABASE_URL=file:./summaries.db
        ```

---

## Running the Server

Start the backend server with:

```
npm run start

```
For development with automatic reload, use:
```
npm run dev
```
By default, the server runs on port 8080.

---

## Usage

-   **Health Check:**
    `GET /api/health`
    Confirm server status and AI provider in use.
-   **Generate Summary:**
    `POST /api/summarize`
    Accepts JSON (`prompt` and `text`) or a multipart form-data upload (file + `prompt`). Returns summary and shareable link.
-   **Get Summary by ID:**
    `GET /api/summaries/:id`
    Retrieves stored summary data.
-   **Public Share Page:**
    `GET /s/:id`
    Views summary rendered as Markdown in HTML.
-   **Email Summary:**
    `POST /api/email`
    Sends summary via email (requires SMTP config).

> Note: Admin API endpoints are protected with basic authentication.

---

## Project Structure

-   `index.js` — Express server and route handlers
-   `db.js` — SQLite database setup and migrations
-   `script.js` — Frontend JavaScript for API interaction
-   `index.html` — Simple frontend UI
-   `.env.example` — Environment variable template
-   `package.json` — Project metadata and dependencies

---

## Development Quick Start (Local)

1.  In terminal A (backend):
    ```
    cd server
    cp .env.example .env # Set API keys and SMTP config
    npm install
    npm run dev
    ```
2.  In terminal B (frontend):
    ```
    cd client
    python -m http.server 5173
    ```
3.  Open your browser at `http://localhost:5173`
    -   Adjust backend URL in `client/script.js` (`API_BASE`) if needed.

---

## Dependencies

-   express
-   dotenv
-   cors
-   multer
-   nodemailer
-   groq-sdk
-   openai
-   sqlite3
-   express-rate-limit
-   morgan
-   basic-auth
-   marked
-   uuid

---

## Contact

For questions or support, contact: **navneetsagar15@gmail.com**
