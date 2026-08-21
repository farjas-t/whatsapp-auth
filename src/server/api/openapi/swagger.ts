import swaggerUi from 'swagger-ui-express';
import { Router } from 'express';

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'WhatsApp Inbound Verification Microservice API',
    version: '1.0.0',
    description: `
Self-hosted, multi-tenant WhatsApp Inbound Verification Microservice API.

Turn incoming WhatsApp messages into verified session tokens for external client applications.

### Authentication
Authenticate API requests using the Project API Key in the \`Authorization\` header:
\`\`\`http
Authorization: Bearer sk_live_...
\`\`\`
    `,
  },
  servers: [
    {
      url: '/',
      description: 'Current Server',
    },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'API Key (sk_live_...)',
        description: 'Provide your Project API Key prefixed with Bearer',
      },
    },
    schemas: {
      CreateSessionRequest: {
        type: 'object',
        properties: {
          ttl: {
            type: 'integer',
            description: 'Time-to-live in seconds (overrides project default)',
            example: 300,
            minimum: 30,
            maximum: 86400,
          },
          metadata: {
            type: 'object',
            description: 'Custom key-value metadata to attach to the session (e.g. userId, redirectUrl)',
            example: {
              userId: 'usr_987654',
              purpose: 'login',
            },
          },
        },
      },
      CreateSessionResponse: {
        type: 'object',
        properties: {
          sessionId: {
            type: 'string',
            example: 'sess_AbCdEf1234567890',
          },
          code: {
            type: 'string',
            description: 'The verification code to be sent by the user',
            example: 'AUTH-9X2K7L',
          },
          deepLink: {
            type: 'string',
            description: 'Formatted wa.me deep link with prefilled verification code',
            example: 'https://wa.me/15551234567?text=AUTH-9X2K7L',
          },
          qrDataUrl: {
            type: 'string',
            description: 'Base64 PNG/SVG data URL of the wa.me deep link QR code for desktop users',
          },
          expiresAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-08-21T12:05:00.000Z',
          },
          ttlSeconds: {
            type: 'integer',
            example: 300,
          },
        },
      },
      SessionStatusResponse: {
        type: 'object',
        properties: {
          sessionId: {
            type: 'string',
            example: 'sess_AbCdEf1234567890',
          },
          status: {
            type: 'string',
            enum: ['PENDING', 'VERIFIED', 'EXPIRED', 'CANCELLED'],
            example: 'VERIFIED',
          },
          phoneNumber: {
            type: 'string',
            nullable: true,
            description: 'Verified sender phone number in E.164 standard format',
            example: '15551234567',
          },
          verifiedAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            example: '2026-08-21T12:01:23.000Z',
          },
          metadata: {
            type: 'object',
            nullable: true,
            example: {
              userId: 'usr_987654',
            },
          },
          expiresAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-08-21T12:05:00.000Z',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-08-21T12:00:00.000Z',
          },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'string',
            example: 'Unauthorized',
          },
          message: {
            type: 'string',
            example: 'Invalid or revoked API Key.',
          },
        },
      },
    },
  },
  paths: {
    '/api/v1/sessions/create': {
      post: {
        summary: 'Create Verification Session',
        description: 'Generates a new unique verification session with custom prefix, single-use code, and prefilled wa.me deep link.',
        security: [{ ApiKeyAuth: [] }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/CreateSessionRequest',
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Session created successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/CreateSessionResponse',
                },
              },
            },
          },
          401: {
            description: 'Unauthorized (invalid or missing API Key)',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
          429: {
            description: 'Rate limit exceeded',
          },
        },
      },
    },
    '/api/v1/sessions/{sessionId}/status': {
      get: {
        summary: 'Get Session Status',
        description: 'Retrieves current verification status, verified phone number, and metadata.',
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            description: 'The unique ID of the session',
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          200: {
            description: 'Session status details',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/SessionStatusResponse',
                },
              },
            },
          },
          404: {
            description: 'Session not found for this project',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorResponse',
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/sessions/{sessionId}/cancel': {
      post: {
        summary: 'Cancel Verification Session',
        description: 'Cancels an active pending verification session.',
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          200: {
            description: 'Session cancelled successfully',
          },
          400: {
            description: 'Session cannot be cancelled',
          },
        },
      },
    },
    '/api/v1/health': {
      get: {
        summary: 'Health Check',
        description: 'Returns service uptime, memory metrics, and WhatsApp connection state.',
        responses: {
          200: {
            description: 'Service health information',
          },
        },
      },
    },
  },
};

export const swaggerRouter = Router();

swaggerRouter.get('/json', (_req, res) => {
  res.json(openApiSpec);
});

swaggerRouter.use('/', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
  customSiteTitle: 'WhatsApp Auth API Documentation',
  customCss: '.swagger-ui .topbar { display: none }',
}));

export { openApiSpec };
