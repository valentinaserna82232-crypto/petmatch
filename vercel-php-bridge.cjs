process.env.LAMBDA_TASK_ROOT = process.env.LAMBDA_TASK_ROOT || '/var/task';

const originalLauncher = require('./launcher-orig.js');

exports.launcher = async (event, context) => {
  let normalizedEvent = { ...event };

  if (normalizedEvent.Action === 'Invoke') {
    let invokeBody = normalizedEvent.body;
    if (Array.isArray(invokeBody)) {
      invokeBody = Buffer.from(invokeBody).toString('utf8');
    } else if (Buffer.isBuffer(invokeBody)) {
      invokeBody = invokeBody.toString('utf8');
    }

    let invokeRequest = null;
    if (typeof invokeBody === 'string' && invokeBody.trim() !== '') {
      try {
        invokeRequest = JSON.parse(invokeBody);
      } catch {
        invokeRequest = null;
      }
    }

    const source = invokeRequest || normalizedEvent;
    const headers = source.headers || normalizedEvent.headers || {};
    let body = source.body;
    if (Array.isArray(body)) body = Buffer.from(body);
    else if (typeof body === 'string') {
      body = Buffer.from(body, source.encoding === 'base64' ? 'base64' : 'utf8');
    } else if (body !== undefined && body !== null) {
      body = Buffer.from(JSON.stringify(body));
    } else {
      body = undefined;
    }

    normalizedEvent = {
      httpMethod: source.method || source.httpMethod || normalizedEvent.httpMethod || 'GET',
      path: source.path || source.rawPath || normalizedEvent.path || normalizedEvent.rawPath || '/',
      host:
        source.host || normalizedEvent.host || headers['x-forwarded-host'] || headers.host,
      headers,
      body,
    };
  } else {
    const headers = normalizedEvent.headers || {};
    if (Array.isArray(normalizedEvent.body)) {
      normalizedEvent.body = Buffer.from(normalizedEvent.body);
    } else if (typeof normalizedEvent.body === 'string') {
      normalizedEvent.body = Buffer.from(
        normalizedEvent.body,
        normalizedEvent.isBase64Encoded ? 'base64' : 'utf8'
      );
    } else {
      normalizedEvent.body = undefined;
    }
    normalizedEvent.host =
      normalizedEvent.host || headers['x-forwarded-host'] || headers.host;
    normalizedEvent.path =
      normalizedEvent.path || normalizedEvent.rawPath || normalizedEvent.requestPath || '/';
  }

  return originalLauncher.launcher(normalizedEvent, context);
};
