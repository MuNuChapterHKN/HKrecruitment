import { google } from 'googleapis';
import { Result, ok, err, fromPromise } from 'neverthrow';

export type GoogleAuth = InstanceType<typeof google.auth.OAuth2>;

export class GoogleService {
  static scopes = [
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/calendar.events',
  ];

  private oauth2Client: GoogleAuth | null = null;

  constructor(
    private clientId: string | undefined,
    private clientSecret: string | undefined,
    private refreshToken: string | undefined
  ) {}

  hasCredentials(): boolean {
    return Boolean(this.clientId && this.clientSecret && this.refreshToken);
  }

  private getClient(): Result<GoogleAuth, Error> {
    if (!this.hasCredentials()) {
      return err(
        new Error(
          'Missing required OAuth credentials: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_REFRESH_TOKEN'
        )
      );
    }

    if (!this.oauth2Client) {
      this.oauth2Client = new google.auth.OAuth2(
        this.clientId,
        this.clientSecret
      );

      this.oauth2Client.setCredentials({
        refresh_token: this.refreshToken,
      });
    }

    return ok(this.oauth2Client);
  }

  async getAuth(): Promise<Result<GoogleAuth, Error>> {
    const clientResult = this.getClient();

    if (clientResult.isErr()) {
      return err(clientResult.error);
    }

    const client = clientResult.value;

    return fromPromise(client.getAccessToken(), (error) =>
      error instanceof Error
        ? error
        : new Error('Failed to obtain Google access token')
    ).andThen(({ token }) =>
      token ? ok(client) : err(new Error('No access token received'))
    );
  }

  async refresh(): Promise<Result<string, Error>> {
    const clientResult = this.getClient();

    if (clientResult.isErr()) {
      return err(clientResult.error);
    }

    const client = clientResult.value;

    return fromPromise(client.refreshAccessToken(), (error) =>
      error instanceof Error
        ? error
        : new Error('Failed to refresh Google access token')
    ).andThen(({ credentials }) => {
      if (!credentials.access_token) {
        return err(new Error('No access token received'));
      }

      return ok(credentials.access_token);
    });
  }
}

export const service = new GoogleService(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REFRESH_TOKEN
);
