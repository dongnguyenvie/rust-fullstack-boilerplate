use rb_kernel_core::AppError;
use rb_kernel_db::Conn;

use super::UseCases;

impl UseCases {
    /// Renumbers the member's live photos 0..n-1 without gaps (PHO-7), inside the caller's
    /// transaction.
    pub(crate) async fn compact_positions(
        &self,
        conn: &mut rb_kernel_db::Tx<'_>,
        user_id: &str,
    ) -> Result<(), AppError> {
        let rows = self.repo.active_photos(conn.conn(), user_id).await?;
        let now = self.clock.now();
        for (position, row) in rows.iter().enumerate() {
            let position = position as i32;
            if row.position != position {
                let c: Conn<'_> = conn.conn();
                self.repo.set_position(c, &row.id, position, now).await?;
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    #[ignore = "test ticket: repo: compact_positions closes the gap a deleted photo leaves"]
    fn compact_positions_rules() {}
}
