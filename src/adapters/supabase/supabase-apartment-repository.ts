import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import type { Apartment, ApartmentInput } from '../../domain/apartment/schema';
import type { ApartmentRepository, NewApartment } from '../../ports/apartment-repository';
import { ConflictError, DataSourceError, ForbiddenError, NotFoundError } from '../../ports/errors';
import { APARTMENT_SELECT, type ApartmentRow, fromRow, toWriteRow } from './apartment-row';

const TABLE = 'apartments';
const PUBLIC_STATUSES = ['available', 'reserved'];

/** Translates PostgREST/Postgres failures into port errors (never leaks vendor details upward). */
function translate(error: PostgrestError, context: string): Error {
  switch (error.code) {
    case '23505': // unique_violation
      return new ConflictError(`${context}: already exists`);
    case '42501': // insufficient_privilege / RLS violation
      return new ForbiddenError(`${context}: not allowed`);
    case '23514': // check_violation
    case '22P02': // invalid_text_representation
      return new DataSourceError(`${context}: rejected by database constraints (${error.message})`);
    default:
      return new DataSourceError(`${context}: ${error.message}`);
  }
}

/**
 * Supabase (PostgREST) implementation of the `ApartmentRepository` port.
 *
 * Authorization is enforced by Row Level Security, not here: with the anon key only
 * public listings are visible; writes need a signed-in user in the `admins` allowlist.
 */
export class SupabaseApartmentRepository implements ApartmentRepository {
  constructor(private readonly client: SupabaseClient) {}

  async listPublic(): Promise<Apartment[]> {
    const { data, error } = await this.client
      .from(TABLE)
      .select(APARTMENT_SELECT)
      .in('status', PUBLIC_STATUSES)
      .order('created_at', { ascending: false })
      .order('id');
    if (error) throw translate(error, 'listPublic');
    return (data as unknown as ApartmentRow[]).map(fromRow);
  }

  async listAll(): Promise<Apartment[]> {
    const { data, error } = await this.client
      .from(TABLE)
      .select(APARTMENT_SELECT)
      .order('created_at', { ascending: false })
      .order('id');
    if (error) throw translate(error, 'listAll');
    return (data as unknown as ApartmentRow[]).map(fromRow);
  }

  async findById(id: string): Promise<Apartment | null> {
    const { data, error } = await this.client
      .from(TABLE)
      .select(APARTMENT_SELECT)
      .eq('id', id)
      .maybeSingle();
    if (error) throw translate(error, `findById(${id})`);
    return data ? fromRow(data as unknown as ApartmentRow) : null;
  }

  async create({ id, slug, input }: NewApartment): Promise<Apartment> {
    const { data, error } = await this.client
      .from(TABLE)
      .insert({ id, slug, ...toWriteRow(input) })
      .select(APARTMENT_SELECT)
      .single();
    if (error) throw translate(error, `create(${id})`);
    return fromRow(data as unknown as ApartmentRow);
  }

  async update(id: string, input: ApartmentInput): Promise<Apartment> {
    const { data, error } = await this.client
      .from(TABLE)
      .update(toWriteRow(input))
      .eq('id', id)
      .select(APARTMENT_SELECT)
      .maybeSingle();
    if (error) throw translate(error, `update(${id})`);
    // RLS hides rows the caller may not touch, so "forbidden" also looks like "not found".
    if (!data) throw new NotFoundError(`Listing ${id} not found`);
    return fromRow(data as unknown as ApartmentRow);
  }

  async delete(id: string): Promise<void> {
    const { data, error } = await this.client.from(TABLE).delete().eq('id', id).select('id');
    if (error) throw translate(error, `delete(${id})`);
    if (!data || data.length === 0) throw new NotFoundError(`Listing ${id} not found`);
  }
}
