FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npx prisma db push && npm run db:seed && npm run build
EXPOSE 4000
CMD ["npm", "start"]
