# AI Meeting Notes Summarizer & Sharer (Upgraded)

This project provides an AI-powered meeting notes summarizer and sharer application with the following features:

Summarizes meeting transcripts using AI (Groq or OpenAI)

Stores summaries in a SQLite database

Provides shareable 1-click summary links

Supports file upload (.txt, .md) or direct text input

Basic admin authentication for managing summaries

Rate limiting and usage logging for API requests

Email summaries functionality via SMTP

Features
Generate concise, well-structured meeting summaries from raw transcripts

Save and retrieve summaries via API

Public summary share pages render markdown to HTML

Configurable AI provider and model through environment variables

Simple frontend interface to interact with the API

Getting Started
Prerequisites
Node.js 18 or higher installed

Groq API key or OpenAI API key

SMTP credentials for sending emails (optional)

Installation
Clone the repository

Install dependencies:

npm install
 
 Create a .env file based on file.env.example and configure your environment variables:

# ==== Required (choose one provider) ====
GROQ_API_KEY=your_groq_api_key_here
# or
OPENAI_API_KEY=your_openai_api_key_here

# ==== Optional Model Tweaks ====
GROQ_MODEL=llama-3.1-70b-versatile
OPENAI_MODEL=gpt-4o-mini

# ==== Server ====
PORT=8080
CORS_ORIGIN=http://localhost:5173

# ==== SMTP (for nodemailer) ====
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@example.com
SMTP_PASS=your_email_password
SMTP_FROM="AI Notetaker <your_email@example.com>"

# ==== Admin (Basic Auth for admin endpoints) ====
ADMIN_USER=admin
ADMIN_PASS=changeme

RATE_LIMIT=100   # max requests per day per IP
AUTH_SECRET=some_random_long_secret   # for one-click summary links

# Database
DATABASE_URL=file:./summaries.db
Start the server:


npm run start

Usage
Health Check: Access /api/health to verify the server status and AI provider in use.

Summarize: Send POST requests to /api/summarize with either a JSON body containing prompt and text or a multipart form-data including a file and prompt to generate meeting summaries.

Retrieve Summaries: GET /api/summaries/:id returns summary data by ID.

Public Share: Visit /s/:id to view a rendered HTML page of the summary.

Admin Interface and API endpoints are protected via Basic Authentication.

Email summaries using the /api/email endpoint (requires SMTP configuration).

Project Structure
index.js: Main Express.js server implementation and route handlers.

db.js: SQLite database setup and schema migrations.

package.json: Project metadata and dependencies.

script.js: Frontend JavaScript to interact with backend APIs.

index.html: Frontend HTML interface.

.env.example: Environment variable template (do not commit actual secrets).

Dependencies
express

dotenv

cors

multer

nodemailer

groq-sdk

openai

sqlite3

express-rate-limit

morgan

basic-auth

marked


Contact
For questions or support, please contact navneetsagar15@gmail.com.
