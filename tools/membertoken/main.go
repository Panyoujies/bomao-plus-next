package main

import (
	"fmt"
	"os"

	"bomaos-admin-api-go/internal/config"
	"bomaos-admin-api-go/internal/repo"
	"bomaos-admin-api-go/internal/security"
)

func main() {
	cfg, err := config.Load(os.Args[1])
	if err != nil {
		panic(err)
	}
	store, err := repo.Open(cfg, config.Location())
	if err != nil {
		panic(err)
	}
	defer store.Close()
	var member struct {
		Id       int
		Email    string
		TenantId int
	}
	if err := store.DB.Table("sys_member").
		Select("id, email, tenant_id").
		Where("deleted = 0 AND state = 0 AND email <> ''").
		Order("id DESC").Limit(1).Scan(&member).Error; err != nil {
		panic(err)
	}
	if member.Email == "" {
		panic("no member")
	}
	tenant := member.TenantId
	token, err := security.BuildToken(security.Subject{Username: member.Email, TenantID: &tenant}, 3600, cfg.App.TokenKey)
	if err != nil {
		panic(err)
	}
	fmt.Fprintf(os.Stderr, "member_id=%d tenant=%d\n", member.Id, tenant)
	fmt.Print(token)
}
