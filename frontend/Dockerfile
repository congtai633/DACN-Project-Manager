FROM node:22-bullseye

WORKDIR /app

RUN npm config set registry https://registry.npmjs.org/

COPY package*.json ./

RUN npm install --legacy-peer-deps --no-audit --no-fund

COPY . .

EXPOSE 8081 19000 19001 19002

CMD ["npx", "expo", "start", "--lan"]
