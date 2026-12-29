package repository

import (
	"context"
	"testing"
)

func TestDeleteAdminLogsRequiresCutoffDate(t *testing.T) {
	if _, err := (&AdminRepo{}).DeleteAdminLogs(context.Background(), ""); err == nil {
		t.Fatal("DeleteAdminLogs() must reject an empty cutoff instead of deleting every audit log")
	}
}
