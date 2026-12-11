FROM mcr.microsoft.com/playwright:v1.65.2-noble
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY src ./src
COPY config ./config
RUN mkdir -p /app/data && chown -R pwuser:pwuser /app
USER pwuser
CMD ["xvfb-run","-a","node","src/main.js"]
