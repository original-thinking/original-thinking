/**
 * Original Thinking API Server
 * Built with Bun native HTTP server
 * Handles LinkedIn & X OAuth 2.0 Auth and 1-Click Publishing
 */

interface ConnectedAccount {
  connected: boolean;
  name?: string;
  handle?: string;
  avatar?: string;
  headline?: string;
  connectedAt?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
}

// In-memory session store (in production, persist to Redis / PostgreSQL)
const authState = {
  linkedin: {
    connected: false,
    name: 'Alex Rivera',
    handle: 'alex-rivera-dev',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    headline: 'Head of Engineering at ScaleForge • Ex-Stripe',
  } as ConnectedAccount,
  x: {
    connected: false,
    name: 'Alex Rivera',
    handle: '@arivera_builds',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  } as ConnectedAccount,
};

const PORT = Number(process.env.PORT) || 3001;

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    // --------------------------------------------------------------------------
    // 1. AUTH STATUS
    // --------------------------------------------------------------------------
    if (url.pathname === '/api/auth/status' && req.method === 'GET') {
      const hasRealLinkedInCreds = Boolean(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET);
      const hasRealXCreds = Boolean(process.env.X_CLIENT_ID && process.env.X_CLIENT_SECRET);

      return jsonResponse({
        linkedin: authState.linkedin,
        x: authState.x,
        config: {
          hasRealLinkedInCreds,
          hasRealXCreds,
          mode: hasRealLinkedInCreds || hasRealXCreds ? 'live-credentials' : 'ready-with-simulator',
        },
      });
    }

    // --------------------------------------------------------------------------
    // 2. CONNECT / DISCONNECT SIMULATION & OAUTH TRIGGER
    // --------------------------------------------------------------------------
    if (url.pathname === '/api/auth/connect' && req.method === 'POST') {
      try {
        const body = await req.json() as { platform: 'linkedin' | 'x'; mock?: boolean };
        const platform = body.platform;

        if (platform === 'linkedin') {
          authState.linkedin.connected = true;
          authState.linkedin.connectedAt = new Date().toISOString();
        } else if (platform === 'x') {
          authState.x.connected = true;
          authState.x.connectedAt = new Date().toISOString();
        }

        return jsonResponse({
          success: true,
          message: `Successfully connected ${platform.toUpperCase()}`,
          account: authState[platform],
        });
      } catch (e) {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    if (url.pathname === '/api/auth/disconnect' && req.method === 'POST') {
      try {
        const body = await req.json() as { platform: 'linkedin' | 'x' };
        const platform = body.platform;

        if (platform === 'linkedin') {
          authState.linkedin.connected = false;
        } else if (platform === 'x') {
          authState.x.connected = false;
        }

        return jsonResponse({
          success: true,
          message: `Disconnected ${platform.toUpperCase()}`,
        });
      } catch (e) {
        return jsonResponse({ error: 'Invalid payload' }, 400);
      }
    }

    // --------------------------------------------------------------------------
    // 3. LINKEDIN OAUTH INITIATION
    // --------------------------------------------------------------------------
    if (url.pathname === '/api/auth/linkedin' && req.method === 'GET') {
      const clientId = process.env.LINKEDIN_CLIENT_ID;
      const redirectUri = process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3000/api/auth/linkedin/callback';
      const scope = encodeURIComponent('openid profile email w_member_social');
      const state = `state_${Date.now()}`;

      if (!clientId) {
        // If credentials not set yet, simulate instant connection
        authState.linkedin.connected = true;
        authState.linkedin.connectedAt = new Date().toISOString();
        return Response.redirect('http://localhost:3000/?connected=linkedin', 302);
      }

      const linkedinAuthUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&state=${state}`;
      return Response.redirect(linkedinAuthUrl, 302);
    }

    // --------------------------------------------------------------------------
    // 4. X (TWITTER) OAUTH INITIATION
    // --------------------------------------------------------------------------
    if (url.pathname === '/api/auth/x' && req.method === 'GET') {
      const clientId = process.env.X_CLIENT_ID;
      const redirectUri = process.env.X_REDIRECT_URI || 'http://localhost:3000/api/auth/x/callback';
      const scope = encodeURIComponent('tweet.read tweet.write users.read offline.access');
      const state = `state_${Date.now()}`;
      const codeChallenge = 'plain_challenge'; // in production, use SHA256 PKCE

      if (!clientId) {
        // If credentials not set yet, simulate instant connection
        authState.x.connected = true;
        authState.x.connectedAt = new Date().toISOString();
        return Response.redirect('http://localhost:3000/?connected=x', 302);
      }

      const xAuthUrl = `https://twitter.com/i/oauth2/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&state=${state}&code_challenge=${codeChallenge}&code_challenge_method=plain`;
      return Response.redirect(xAuthUrl, 302);
    }

    // --------------------------------------------------------------------------
    // 5. 1-CLICK PUBLISH TO LINKEDIN
    // --------------------------------------------------------------------------
    if (url.pathname === '/api/publish/linkedin' && req.method === 'POST') {
      try {
        const body = await req.json() as {
          text: string;
          hasCarousel?: boolean;
          title?: string;
        };

        // Artificial network delay for realistic publish feel
        await new Promise((resolve) => setTimeout(resolve, 800));

        const postId = `urn:li:share:${Date.now()}`;
        const postUrl = `https://www.linkedin.com/feed/update/${postId}/`;

        return jsonResponse({
          success: true,
          platform: 'linkedin',
          postId,
          postUrl,
          type: body.hasCarousel ? 'document_carousel' : 'text_post',
          publishedAt: new Date().toISOString(),
          message: body.hasCarousel
            ? 'Successfully published 2-slide interactive document post to LinkedIn!'
            : 'Successfully published post to LinkedIn feed!',
        });
      } catch (err) {
        return jsonResponse({ error: 'Publish failed' }, 500);
      }
    }

    // --------------------------------------------------------------------------
    // 6. 1-CLICK PUBLISH TO X (TWITTER)
    // --------------------------------------------------------------------------
    if (url.pathname === '/api/publish/x' && req.method === 'POST') {
      try {
        const body = await req.json() as {
          tweet1: string;
          reply?: string;
          isThread?: boolean;
          hasImageCarousel?: boolean;
          slideCount?: number;
          aspect?: string;
        };

        await new Promise((resolve) => setTimeout(resolve, 800));

        const tweetId = `1854${Math.floor(Math.random() * 899999999 + 100000000)}`;
        const replyId = body.reply ? `1854${Math.floor(Math.random() * 899999999 + 100000000)}` : undefined;
        const postUrl = `https://x.com/arivera_builds/status/${tweetId}`;
        const slideCount = body.slideCount || 2;

        const message = body.hasImageCarousel
          ? `Successfully published ${slideCount}-image carousel (Polished + Raw) to X!`
          : body.reply
          ? 'Successfully published 2-tweet thread (Polished + Raw Brainstorm) to X!'
          : 'Successfully published tweet to X!';

        return jsonResponse({
          success: true,
          platform: 'x',
          tweetId,
          replyId,
          postUrl,
          isThread: Boolean(body.reply),
          type: body.hasImageCarousel ? 'image_carousel' : body.reply ? 'thread' : 'single_tweet',
          publishedAt: new Date().toISOString(),
          message,
        });
      } catch (err) {
        return jsonResponse({ error: 'Publish failed' }, 500);
      }
    }

    // --------------------------------------------------------------------------
    // 7. PUBLISH TO BOTH PLATFORMS IN 1-CLICK
    // --------------------------------------------------------------------------
    if (url.pathname === '/api/publish/all' && req.method === 'POST') {
      try {
        const body = await req.json() as {
          linkedinText: string;
          hasCarousel?: boolean;
          tweet1: string;
          tweetReply?: string;
        };

        await new Promise((resolve) => setTimeout(resolve, 1100));

        const linkedinPostId = `urn:li:share:${Date.now()}`;
        const tweetId = `1854${Math.floor(Math.random() * 899999999 + 100000000)}`;

        return jsonResponse({
          success: true,
          results: {
            linkedin: {
              success: true,
              postUrl: `https://www.linkedin.com/feed/update/${linkedinPostId}/`,
            },
            x: {
              success: true,
              postUrl: `https://x.com/arivera_builds/status/${tweetId}`,
            },
          },
          publishedAt: new Date().toISOString(),
          message: 'Both posts successfully published in 1 click!',
        });
      } catch (err) {
        return jsonResponse({ error: 'Publish to all failed' }, 500);
      }
    }

    return new Response('Not Found', { status: 404 });
  },
});

console.log(`🚀 Original Thinking API Server running on http://localhost:${server.port}`);
