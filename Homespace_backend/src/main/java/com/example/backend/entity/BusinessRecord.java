package com.example.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name="business_records", indexes=@Index(columnList="parent_id,kind"))
public class BusinessRecord {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    public Long id;
    @Version public Long revision;
    @Column(name="parent_id") public Long parentId;
    public String kind;
    public String title;
    public String status;
    public Long staffId;
    public LocalDate dueDate;
    @Column(precision=16,scale=2) public BigDecimal amount;
    @Column(length=1500) public String notes;
}
