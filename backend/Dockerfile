FROM mcr.microsoft.com/dotnet/sdk:10.0.404 AS build
WORKDIR /src
COPY global.json ./
COPY DailyEnglish.Api/DailyEnglish.Api.csproj DailyEnglish.Api/
RUN dotnet restore DailyEnglish.Api/DailyEnglish.Api.csproj
COPY DailyEnglish.Api/ DailyEnglish.Api/
RUN dotnet publish DailyEnglish.Api/DailyEnglish.Api.csproj -c Release --no-restore -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /out/ ./
USER $APP_UID
CMD ["sh", "-ec", "dotnet DailyEnglish.Api.dll --init-local && exec dotnet DailyEnglish.Api.dll"]
