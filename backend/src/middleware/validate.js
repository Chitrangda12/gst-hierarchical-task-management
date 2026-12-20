// validate(schema, 'body' | 'query' | 'params') – replaces the raw input with the parsed (typed, trimmed) data.
module.exports = (schema, source = 'body') => (req, res, next) => {
  const parsed = schema.parse(req[source]);
  if (source === 'query') Object.defineProperty(req, 'query', { value: parsed, writable: true });
  else req[source] = parsed;
  next();
};
