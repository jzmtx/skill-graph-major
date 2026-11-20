# SkillGraph Next.js Frontend Dockerfile
FROM node:20-alpine AS base

# Install dependencies only when needed
WORKDIR /app

# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat

COPY package.json package-lock.json* ./
RUN npm install

# Copy application source
COPY . .

# Set environment variables for production
ENV NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    PORT=3000

# Build Next.js
RUN npm run build

# Expose port
EXPOSE 3000

# Start Next.js standalone server
CMD ["npm", "start"]

