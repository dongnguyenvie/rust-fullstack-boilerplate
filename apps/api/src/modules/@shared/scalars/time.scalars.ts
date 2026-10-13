import { GraphQLError, GraphQLScalarType, Kind } from 'graphql';
import {
  calendarDate,
  dateOnlyFromDate,
  instantIso,
  parseInstant,
} from '@repo/core';

function scalar<Input>(
  name: string,
  description: string,
  parse: (value: unknown) => Input,
  serialize: (value: unknown) => string,
) {
  const checked = <T>(fn: (value: unknown) => T, value: unknown): T => {
    try {
      return fn(value);
    } catch (error) {
      throw new GraphQLError(`${name}: ${(error as Error).message}`);
    }
  };
  return new GraphQLScalarType<Input, string>({
    name,
    description,
    serialize: (value) => checked(serialize, value),
    parseValue: (value) => checked(parse, value),
    parseLiteral(ast) {
      if (ast.kind !== Kind.STRING) throw new GraphQLError(`${name} expects a string literal`);
      return checked(parse, ast.value);
    },
  });
}

export const CalendarDateScalar = scalar(
  'CalendarDate',
  'Calendar day YYYY-MM-DD, without time or timezone.',
  calendarDate,
  (value) =>
    value instanceof Date || (typeof value === 'string' && value.includes('T'))
      ? dateOnlyFromDate(value)
      : calendarDate(value),
);

export const DateTimeScalar = scalar(
  'DateTime',
  'Absolute instant. Input requires Z or an explicit offset; output is ISO 8601 UTC.',
  parseInstant,
  instantIso,
);
