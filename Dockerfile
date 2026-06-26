
# Use Node.js 20 as the base
FROM node:20-slim

# Set working directory
WORKDIR /app

# Copy package files first for better caching
COPY package.json package-lock.json* .npmrc* ./

# Install ALL dependencies (including build tools)
RUN npm install

# Copy the rest of the application
COPY . .

# Run the frontend build
RUN npm run build

# Expose the standard Cloud Run port
EXPOSE 8080

# Set production environment
ENV NODE_ENV=production
ENV PORT=8080

# Start the server using node with tsx support
CMD ["npm", "start"]
