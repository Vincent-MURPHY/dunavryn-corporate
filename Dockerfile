FROM python:3.13-slim
WORKDIR /app
COPY sandbox/serve.py /app/serve.py
COPY *.html *.svg *.png *.xml *.txt /app/site/
COPY assets /app/site/assets
COPY docs /app/site/docs
COPY evidence /app/site/evidence
COPY register /app/site/register
COPY adversarial-lab /app/site/adversarial-lab
COPY telecom-lab /app/site/telecom-lab
COPY stripe-mcp /app/site/stripe-mcp
COPY murphy-rentals /app/site/murphy-rentals
COPY preview /app/site/preview
COPY prototypes /app/site/prototypes
COPY console /app/site/console
COPY ats-api-reference.md /app/site/ats-api-reference.md
USER 65532:65532
EXPOSE 8080
CMD ["python", "-u", "/app/serve.py"]
